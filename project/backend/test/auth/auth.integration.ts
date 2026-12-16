// Vérifie le service d'inscription avec les vrais providers et PostgreSQL.
import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { HttpException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";
import { eq, or } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { externalIdentities, users } from "../../db/schema";
import { AuthModule } from "../../src/auth/auth.module";
import { AuthService } from "../../src/auth/auth.service";
import { RegisterDto } from "../../src/auth/dto/register.dto";
import { RegisteredUserDto } from "../../src/auth/dto/registeredUser.dto";
import { PasswordService } from "../../src/auth/password/password.service";
import { DatabaseService } from "../../src/database/database.service";

const PASSWORD = "  Mot de Passe É🔐  ";

function assertConflict(error: unknown, code: string): void {
  assert.ok(error instanceof HttpException);
  assert.equal(error.getStatus(), 409);
  const message =
    code === "EMAIL_TAKEN" ? "Email already taken" : "Username already taken";
  assert.deepEqual(error.getResponse(), { code, message });
  assert.equal(error.cause, undefined);
}

describe("Inscription locale sur PostgreSQL", () => {
  let moduleRef: TestingModule;
  let auth: AuthService;
  let database: DatabaseService;
  let passwords: PasswordService;

  before(async () => {
    const socket = process.env.AREA_TEST_POSTGRES_SOCKET;
    assert.ok(socket, "Lancer cette suite avec test/db/testPostgres.sh");
    const url = new URL("postgresql://area_test@localhost:5432/postgres");
    url.searchParams.set("host", socket);
    const adminPool = new Pool({ connectionString: url.href });
    try {
      await adminPool.query("CREATE DATABASE registration_test");
    } finally {
      await adminPool.end();
    }

    url.pathname = "/registration_test";
    moduleRef = await Test.createTestingModule({ imports: [AuthModule] })
      .overrideProvider(ConfigService)
      .useValue(new ConfigService({ DATABASE_URL: url.href }))
      .compile();
    auth = moduleRef.get(AuthService);
    database = moduleRef.get(DatabaseService);
    passwords = moduleRef.get(PasswordService);
    await migrate(database.db, { migrationsFolder: "db/migrations" });
  });

  after(async () => {
    await moduleRef?.close();
  });

  function registration(
    username: string,
    locale: RegisterDto["locale"] = "fr",
  ): RegisterDto {
    return {
      username,
      email: `${username.toLowerCase()}@example.test`,
      password: PASSWORD,
      locale,
    };
  }

  it("crée un compte non confirmé avec un hash Argon2id vérifiable et la locale choisie", async () => {
    for (const locale of ["fr", "en"] as const) {
      const input = registration(`Local-${locale}`, locale);
      const account = await auth.register(input);
      assert.deepEqual(account, { id: account.id, email: input.email });

      const [stored] = await database.db
        .select()
        .from(users)
        .where(eq(users.id, account.id));
      assert.ok(stored);
      assert.equal(stored.email, input.email);
      assert.equal(stored.username, input.username);
      assert.equal(stored.locale, locale);
      assert.equal(stored.confirmed, false);
      assert.ok(stored.passwordHash);
      assert.match(stored.passwordHash, /^\$argon2id\$/);
      assert.equal(stored.passwordHash.includes(PASSWORD), false);
      assert.equal(await passwords.verify(PASSWORD, stored.passwordHash), true);
      assert.deepEqual(
        await database.db
          .select()
          .from(externalIdentities)
          .where(eq(externalIdentities.userId, account.id)),
        [],
      );
    }
  });

  it("refuse les doublons réels et conserve le compte initial", async () => {
    const input = registration("Initial");
    const { id } = await auth.register(input);
    const initial = await database.db
      .select()
      .from(users)
      .where(eq(users.id, id));

    const reusedEmail = { ...input, username: "AutreNom" };
    const reusedUsername = { ...input, email: "autre-email@example.test" };
    for (const [duplicate, code] of [
      [reusedEmail, "EMAIL_TAKEN"],
      [reusedUsername, "USERNAME_TAKEN"],
    ] as const) {
      await assert.rejects(auth.register(duplicate), (error: unknown) => {
        assertConflict(error, code);
        return true;
      });
    }

    assert.deepEqual(
      await database.db
        .select()
        .from(users)
        .where(
          or(
            eq(users.email, input.email),
            eq(users.username, input.username),
            eq(users.email, reusedUsername.email),
            eq(users.username, reusedEmail.username),
          ),
        ),
      initial,
    );
    assert.equal(initial.length, 1);
  });

  it("accepte deux noms d'utilisateur dont seule la casse diffère", async () => {
    const first = registration("CaseSensitive");
    const second = {
      ...registration("casesensitive"),
      email: "other-case@example.test",
    };
    await auth.register(first);
    await auth.register(second);

    const accounts = await database.db
      .select({ username: users.username })
      .from(users)
      .where(or(eq(users.email, first.email), eq(users.email, second.email)));
    assert.deepEqual(
      new Set(accounts.map((account) => account.username)),
      new Set([first.username, second.username]),
    );
  });

  async function registerConcurrently(
    first: RegisterDto,
    second: RegisterDto,
    code: string,
  ): Promise<void> {
    const results = await Promise.allSettled([
      auth.register(first),
      auth.register(second),
    ]);
    const successes = results.filter(
      (result): result is PromiseFulfilledResult<RegisteredUserDto> =>
        result.status === "fulfilled",
    );
    const failures = results.filter((result) => result.status === "rejected");
    assert.equal(successes.length, 1);
    assert.equal(failures.length, 1);
    assertConflict(failures[0].reason, code);
    const accounts = await database.db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(
        or(
          eq(users.email, first.email),
          eq(users.email, second.email),
          eq(users.username, first.username),
          eq(users.username, second.username),
        ),
      );
    assert.deepEqual(accounts, [successes[0].value]);
  }

  it("ne crée qu'un compte si deux inscriptions concurrentes partagent l'email", async () => {
    const first = registration("ConcurrentEmail");
    await registerConcurrently(
      first,
      { ...first, username: "AutreConcurrentEmail" },
      "EMAIL_TAKEN",
    );
  });

  it("ne crée qu'un compte si deux inscriptions concurrentes partagent le nom d'utilisateur", async () => {
    const first = registration("ConcurrentUsername");
    await registerConcurrently(
      first,
      { ...first, email: "autre-concurrent@example.test" },
      "USERNAME_TAKEN",
    );
  });
});
