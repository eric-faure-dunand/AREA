// Vérifie l'orchestration et les erreurs du service sans connexion PostgreSQL.
import "reflect-metadata";
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { setImmediate } from "node:timers/promises";
import { HttpException, Logger } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { DrizzleQueryError } from "drizzle-orm";
import { DatabaseError } from "pg";
import { users } from "../../db/schema";
import { AccountConfirmationService } from "../../src/auth/accountConfirmation.service";
import { AccountConfirmationEmailService } from "../../src/auth/accountConfirmationEmail.service";
import { AuthModule } from "../../src/auth/auth.module";
import { AuthService } from "../../src/auth/auth.service";
import { LoginDto } from "../../src/auth/dto/login.dto";
import { RegisterDto } from "../../src/auth/dto/register.dto";
import { PasswordService } from "../../src/auth/password/password.service";
import { DatabaseService } from "../../src/database/database.service";

// Le service reçoit une instance de RegisterDto, comme celle que produit le pipe
// de validation.
const INPUT = Object.assign(new RegisterDto(), {
  email: "alice@example.test",
  username: "AliceDev",
  password: "  Mot de Passe É🔐  ",
  locale: "fr",
});
const HASH = "hash-factice";
const REGISTERED_USER = { id: "uuid-factice", email: INPUT.email };
const TOKEN = "jeton-factice";

function databaseError(code: string, constraint?: string): DrizzleQueryError {
  const cause = new DatabaseError("Détail PostgreSQL factice", 0, "error");
  cause.code = code;
  cause.constraint = constraint;
  return new DrizzleQueryError("INSERT INTO users ...", [HASH], cause);
}

async function expectError(
  operation: Promise<unknown>,
  status: number,
  code: string,
  message: string,
): Promise<void> {
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof HttpException);
    assert.equal(error.getStatus(), status);
    assert.deepEqual(error.getResponse(), { code, message });
    assert.equal(error.cause, undefined);
    return true;
  });
}

describe("AuthService.register", () => {
  let moduleRef: TestingModule;
  let service: AuthService;
  const hash = mock.fn<PasswordService["hash"]>(() => Promise.resolve(HASH));
  const returning = mock.fn<
    (columns: unknown) => Promise<(typeof REGISTERED_USER)[]>
  >(() => Promise.resolve([REGISTERED_USER]));
  const values = mock.fn<
    (user: typeof users.$inferInsert) => { returning: typeof returning }
  >(() => ({ returning }));
  const insert = mock.fn<(table: typeof users) => { values: typeof values }>(
    () => ({ values }),
  );
  const issue = mock.fn<AccountConfirmationService["issue"]>(() =>
    Promise.resolve(TOKEN),
  );
  const send = mock.fn<AccountConfirmationEmailService["send"]>(() =>
    Promise.resolve(),
  );

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({ imports: [AuthModule] })
      .overrideProvider(DatabaseService)
      .useValue({ db: { insert } })
      .overrideProvider(PasswordService)
      .useValue({ hash })
      .overrideProvider(AccountConfirmationService)
      .useValue({ issue })
      .overrideProvider(AccountConfirmationEmailService)
      .useValue({ send })
      .compile();
    service = moduleRef.get(AuthService);
  });

  afterEach(async () => {
    await moduleRef.close();
    for (const method of [hash, insert, values, returning, issue, send]) {
      method.mock.resetCalls();
    }
  });

  it("injecte les services, persiste le compte non confirmé et projette id et email", async () => {
    const result = await service.register(
      Object.assign(new RegisterDto(), INPUT, {
        confirmed: true,
        passwordHash: "hash-injecté-factice",
      }),
    );

    assert.deepEqual(
      hash.mock.calls.map((call) => call.arguments),
      [[INPUT.password]],
    );
    assert.equal(insert.mock.callCount(), 1);
    assert.equal(insert.mock.calls[0].arguments[0], users);
    assert.deepEqual(values.mock.calls[0].arguments[0], {
      email: INPUT.email,
      username: INPUT.username,
      passwordHash: HASH,
      locale: "fr",
      confirmed: false,
    });
    assert.deepEqual(returning.mock.calls[0].arguments[0], {
      id: users.id,
      email: users.email,
    });
    assert.deepEqual(result, REGISTERED_USER);
  });

  it("traduit uniquement les violations d'unicité de l'email et du nom d'utilisateur", async () => {
    for (const [constraint, code, message] of [
      ["uq_users_email", "EMAIL_TAKEN", "Email already taken"],
      ["uq_users_username", "USERNAME_TAKEN", "Username already taken"],
    ]) {
      returning.mock.mockImplementationOnce(() =>
        Promise.reject(databaseError("23505", constraint)),
      );
      await expectError(service.register(INPUT), 409, code, message);
    }
    assert.equal(issue.mock.callCount(), 0);
    assert.equal(send.mock.callCount(), 0);
  });

  it("attend la persistance, puis l'émission et l'envoi à l'adresse retournée par la base", async () => {
    const storedUser = { ...REGISTERED_USER, email: "stored@example.test" };
    const steps: string[] = [];
    returning.mock.mockImplementationOnce(async () => {
      await setImmediate();
      steps.push("persisted");
      return [storedUser];
    });
    issue.mock.mockImplementationOnce(async () => {
      await setImmediate();
      steps.push("issued");
      return TOKEN;
    });
    send.mock.mockImplementationOnce(async () => {
      await setImmediate();
      steps.push("sent");
    });

    assert.deepEqual(await service.register(INPUT), storedUser);
    assert.deepEqual(steps, ["persisted", "issued", "sent"]);
    assert.deepEqual(issue.mock.calls[0].arguments, [storedUser.id]);
    assert.deepEqual(send.mock.calls[0].arguments, [storedUser.email, TOKEN]);
  });

  it("n'envoie rien et ne journalise pas d'avertissement si aucun jeton n'est émis", async (context) => {
    const warn = context.mock.method(Logger.prototype, "warn", () => undefined);
    issue.mock.mockImplementationOnce(() => Promise.resolve(null));

    assert.deepEqual(await service.register(INPUT), REGISTERED_USER);
    assert.equal(send.mock.callCount(), 0);
    assert.equal(warn.mock.callCount(), 0);
  });

  for (const failure of ["issue", "send"] as const) {
    it(`préserve le succès et journalise un avertissement générique (${failure})`, async (context) => {
      const warn = context.mock.method(
        Logger.prototype,
        "warn",
        () => undefined,
      );
      const error = new Error(`${TOKEN} ${INPUT.email} ${INPUT.password}`);
      if (failure === "issue") {
        issue.mock.mockImplementationOnce(() => Promise.reject(error));
      } else {
        send.mock.mockImplementationOnce(() => Promise.reject(error));
      }

      assert.deepEqual(await service.register(INPUT), REGISTERED_USER);
      assert.equal(send.mock.callCount(), failure === "send" ? 1 : 0);
      assert.deepEqual(
        warn.mock.calls.map(({ arguments: args }) => args),
        [["Impossible d’envoyer la confirmation après inscription."]],
      );
    });
  }

  it("masque les contraintes inconnues et les erreurs techniques PostgreSQL", async () => {
    for (const error of [
      databaseError("23505", "uq_autre_contrainte"),
      databaseError("08006", "uq_users_email"),
      new Error("postgresql://test:secret-factice@localhost/db"),
    ]) {
      returning.mock.mockImplementationOnce(() => Promise.reject(error));
      await expectError(
        service.register(INPUT),
        500,
        "INTERNAL_ERROR",
        "Internal error",
      );
    }
  });

  it("masque une erreur du hachage et ne tente aucune insertion", async () => {
    hash.mock.mockImplementationOnce(() =>
      Promise.reject(new Error(INPUT.password)),
    );
    await expectError(
      service.register(INPUT),
      500,
      "INTERNAL_ERROR",
      "Internal error",
    );
    assert.equal(insert.mock.callCount(), 0);
  });
});

describe("AuthService.verifyLocalCredentials", () => {
  let moduleRef: TestingModule;
  let service: AuthService;
  const account = {
    id: REGISTERED_USER.id,
    confirmed: true,
    passwordHash: HASH,
  };
  type Account = Omit<typeof account, "passwordHash"> & {
    passwordHash: string | null;
  };
  const limit = mock.fn<() => Promise<Account[]>>(() =>
    Promise.resolve([account]),
  );
  const verify = mock.fn<PasswordService["verify"]>(() =>
    Promise.resolve(true),
  );
  const input = Object.assign(new LoginDto(), {
    identifier: INPUT.email,
    password: INPUT.password,
  });

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({ imports: [AuthModule] })
      .overrideProvider(DatabaseService)
      .useValue({
        db: { select: () => ({ from: () => ({ where: () => ({ limit }) }) }) },
      })
      .overrideProvider(PasswordService)
      .useValue({ verify })
      .compile();
    service = moduleRef.get(AuthService);
  });

  afterEach(async () => {
    await moduleRef.close();
    limit.mock.resetCalls();
    verify.mock.resetCalls();
  });

  it("vérifie le mot de passe original et ne transmet que l'identifiant du compte", async () => {
    assert.deepEqual(await service.verifyLocalCredentials(input), {
      id: account.id,
    });
    assert.deepEqual(verify.mock.calls[0].arguments, [input.password, HASH]);
  });

  it("vérifie un hash factice valide pour les comptes absents ou sans mot de passe", async () => {
    for (const accounts of [[], [{ ...account, passwordHash: null }]]) {
      limit.mock.mockImplementationOnce(() => Promise.resolve(accounts));

      // Même une correspondance avec le hash factice ne peut ouvrir une session.
      await expectError(
        service.verifyLocalCredentials(input),
        401,
        "INVALID_CREDENTIALS",
        "Invalid credentials",
      );
    }

    assert.equal(verify.mock.callCount(), 2);
    const [password, dummyHash] = verify.mock.calls[0].arguments;
    assert.equal(password, input.password);
    assert.deepEqual(verify.mock.calls[1].arguments, [password, dummyHash]);
    assert.match(dummyHash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    assert.equal(
      await new PasswordService().verify(password, dummyHash),
      false,
    );
  });

  it("vérifie la confirmation uniquement après un mot de passe correct", async () => {
    const unconfirmed = { ...account, confirmed: false };
    limit.mock.mockImplementationOnce(() => Promise.resolve([unconfirmed]));
    verify.mock.mockImplementationOnce(() => Promise.resolve(false));
    await expectError(
      service.verifyLocalCredentials(input),
      401,
      "INVALID_CREDENTIALS",
      "Invalid credentials",
    );

    limit.mock.mockImplementationOnce(() => Promise.resolve([unconfirmed]));
    await expectError(
      service.verifyLocalCredentials(input),
      403,
      "ACCOUNT_NOT_CONFIRMED",
      "Account not confirmed",
    );
  });

  it("masque les détails des erreurs PostgreSQL et Argon2id", async () => {
    limit.mock.mockImplementationOnce(() =>
      Promise.reject(new Error(input.identifier)),
    );
    await expectError(
      service.verifyLocalCredentials(input),
      500,
      "INTERNAL_ERROR",
      "Internal error",
    );
    assert.equal(verify.mock.callCount(), 0);

    verify.mock.mockImplementationOnce(() =>
      Promise.reject(new Error(input.password)),
    );
    await expectError(
      service.verifyLocalCredentials(input),
      500,
      "INTERNAL_ERROR",
      "Internal error",
    );
  });
});
