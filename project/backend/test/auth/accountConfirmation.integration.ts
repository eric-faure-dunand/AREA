// Vérifie le cycle des jetons sur un PostgreSQL temporaire.
import "reflect-metadata";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, describe, it, mock } from "node:test";
import { setTimeout } from "node:timers/promises";
import { HttpException, INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import request from "supertest";
import type { App } from "supertest/types";
import { accountConfirmationTokens, users } from "../../db/schema";
import { AppModule } from "../../src/app.module";
import { AccountConfirmationService } from "../../src/auth/accountConfirmation.service";
import { AccountConfirmationEmailService } from "../../src/auth/accountConfirmationEmail.service";
import { DatabaseService } from "../../src/database/database.service";

const TOKEN_INVALID = { code: "TOKEN_INVALID", message: "Token invalid" };

function assertTokenError(error: unknown, code: string, status = 400): void {
  assert.ok(error instanceof HttpException);
  assert.equal(error.getStatus(), status);
  const body = error.getResponse();
  assert.ok(typeof body === "object" && "code" in body);
  assert.equal(body.code, code);
  assert.equal(error.cause, undefined);
}

describe("Cycle des jetons de confirmation sur PostgreSQL", () => {
  let moduleRef: TestingModule | undefined;
  let app: INestApplication<App> | undefined;
  let database: DatabaseService;
  let service: AccountConfirmationService;
  let observerPool: Pool | undefined;
  const send = mock.fn<AccountConfirmationEmailService["send"]>(() =>
    Promise.resolve(),
  );

  before(async () => {
    const socket = process.env.AREA_TEST_POSTGRES_SOCKET;
    assert.ok(socket, "Lancer cette suite avec test/db/testPostgres.sh");
    const url = new URL("postgresql://area_test@localhost:5432/postgres");
    url.searchParams.set("host", socket);
    const adminPool = new Pool({ connectionString: url.href });
    try {
      await adminPool.query("CREATE DATABASE confirmation_lifecycle_test");
      await adminPool.query(
        "ALTER DATABASE confirmation_lifecycle_test SET search_path TO public, pg_catalog",
      );
    } finally {
      await adminPool.end();
    }

    url.pathname = "/confirmation_lifecycle_test";
    observerPool = new Pool({ connectionString: url.href });
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConfigService)
      .useValue(new ConfigService({ DATABASE_URL: url.href }))
      .overrideProvider(AccountConfirmationEmailService)
      .useValue({ send })
      .compile();
    database = moduleRef.get(DatabaseService);
    service = moduleRef.get(AccountConfirmationService);
    await migrate(database.db, { migrationsFolder: "db/migrations" });
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await (app ?? moduleRef)?.close();
    await observerPool?.end();
  });

  async function createAccount(
    username: string,
    overrides: Pick<
      typeof users.$inferInsert,
      "confirmed" | "passwordHash"
    > = {},
  ): Promise<string> {
    const [account] = await database.db
      .insert(users)
      .values({
        username,
        email: `${username}@example.test`,
        passwordHash: "hash-factice",
        updatedAt: new Date("2000-01-01T00:00:00.000Z"),
        ...overrides,
      })
      .returning({ id: users.id });
    return account.id;
  }

  async function tokensFor(userId: string) {
    return database.db
      .select()
      .from(accountConfirmationTokens)
      .where(eq(accountConfirmationTokens.userId, userId));
  }

  async function accountFor(userId: string) {
    const [account] = await database.db
      .select()
      .from(users)
      .where(eq(users.id, userId));
    assert.ok(account);
    return account;
  }

  async function issue(userId: string): Promise<string> {
    const token = await service.issue(userId);
    assert.ok(token);
    return token;
  }

  async function ageToken(userId: string): Promise<void> {
    await database.db
      .update(accountConfirmationTokens)
      .set({ createdAt: sql`clock_timestamp() - interval '61 seconds'` })
      .where(eq(accountConfirmationTokens.userId, userId));
  }

  function postConfirmation(token: string) {
    assert.ok(app);
    return request(app.getHttpServer())
      .post("/api/auth/confirm")
      .send({ token });
  }

  it(
    "ne restaure pas l'ancien jeton si le SMTP échoue après renouvellement",
    { timeout: 5_000 },
    async () => {
      const userId = await createAccount("renvoi-smtp");
      const previous = await issue(userId);
      await ageToken(userId);
      await createAccount("renvoi-apres-echec");

      let markNextEmail: (token: string) => void = () => undefined;
      const nextEmail = new Promise<string>((resolve) => {
        markNextEmail = resolve;
      });
      send.mock.mockImplementationOnce(() =>
        Promise.reject(new Error("Panne SMTP factice")),
      );
      send.mock.mockImplementationOnce((email, token) => {
        assert.equal(email, "renvoi-apres-echec@example.test");
        markNextEmail(token);
        return Promise.resolve();
      }, 1);
      assert.ok(app);
      const server = request(app.getHttpServer());
      for (const email of [
        "renvoi-smtp@example.test",
        "renvoi-apres-echec@example.test",
      ]) {
        await server
          .post("/api/auth/confirm/resend")
          .send({ email })
          .expect(202)
          .expect("");
      }
      await postConfirmation(await nextEmail).expect(204);
      const [persisted] = await tokensFor(userId);
      const failedToken = send.mock.calls[0].arguments[1];
      assert.equal(
        persisted.tokenHash,
        createHash("sha256").update(failedToken).digest("hex"),
      );
      await postConfirmation(previous).expect(400).expect(TOKEN_INVALID);
      assert.equal(await service.resend(userId), null);
      assert.deepEqual(await tokensFor(userId), [persisted]);
    },
  );

  it("confirme le compte via HTTP, supprime le jeton et refuse sa réutilisation", async () => {
    const userId = await createAccount("http-confirmation");
    const token = await issue(userId);
    await postConfirmation(` ${token} `).expect(400).expect(TOKEN_INVALID);
    assert.equal((await accountFor(userId)).confirmed, false);
    await postConfirmation(token).expect(204).expect("");
    assert.equal((await accountFor(userId)).confirmed, true);
    assert.deepEqual(await tokensFor(userId), []);
    await postConfirmation(token).expect(400).expect(TOKEN_INVALID);
  });

  it("refuse via HTTP un jeton expiré et conserve le compte non confirmé", async () => {
    const userId = await createAccount("http-expiration");
    const token = await issue(userId);
    await database.db
      .update(accountConfirmationTokens)
      .set({ expiresAt: new Date("2000-01-01T00:00:00.000Z") })
      .where(eq(accountConfirmationTokens.userId, userId));
    await postConfirmation(token)
      .expect(400)
      .expect({ code: "TOKEN_EXPIRED", message: "Token expired" });
    assert.equal((await accountFor(userId)).confirmed, false);
    assert.equal((await tokensFor(userId)).length, 1);
  });

  it("n'accepte qu'une des deux confirmations HTTP concurrentes", async () => {
    const userId = await createAccount("http-concurrence");
    const token = await issue(userId);
    const responses = await Promise.all([
      postConfirmation(token),
      postConfirmation(token),
    ]);
    assert.deepEqual(responses.map(({ status }) => status).sort(), [204, 400]);
    assert.equal(responses.find(({ status }) => status === 204)?.text, "");
    assert.deepEqual(
      responses.find(({ status }) => status === 400)?.body,
      TOKEN_INVALID,
    );
    assert.equal((await accountFor(userId)).confirmed, true);
    assert.deepEqual(await tokensFor(userId), []);
  });

  async function expectTokenError(token: string, code: string): Promise<void> {
    await assert.rejects(service.confirm(token), (error: unknown) => {
      assertTokenError(error, code);
      return true;
    });
  }

  it("persiste seulement l'empreinte d'un jeton valable 24 heures", async () => {
    const userId = await createAccount("emission");
    const token = await issue(userId);
    const rows = await tokensFor(userId);
    assert.equal(rows.length, 1);
    const [row] = rows;
    assert.equal(
      row.tokenHash,
      createHash("sha256").update(token).digest("hex"),
    );
    assert.equal(row.expiresAt.getTime() - row.createdAt.getTime(), 86_400_000);
    assert.equal(JSON.stringify(row).includes(token), false);
  });

  it("n'émet rien pour les comptes inexistants, confirmés ou sans mot de passe", async () => {
    const confirmedId = await createAccount("deja-confirme", {
      confirmed: true,
    });
    const oidcId = await createAccount("sans-mot-de-passe", {
      passwordHash: null,
    });
    for (const userId of [
      confirmedId,
      oidcId,
      "00000000-0000-0000-0000-000000000000",
    ]) {
      assert.equal(await service.issue(userId), null);
      assert.equal(await service.resend(userId), null);
      assert.deepEqual(await tokensFor(userId), []);
    }
  });

  it("confirme le compte, actualise sa date et refuse le rejeu", async () => {
    const userId = await createAccount("confirmation");
    const before = await accountFor(userId);
    const token = await issue(userId);
    await service.confirm(token);
    const after = await accountFor(userId);
    assert.equal(after.confirmed, true);
    assert.ok(after.updatedAt > before.updatedAt);
    assert.deepEqual(await tokensFor(userId), []);
    await expectTokenError(token, "TOKEN_INVALID");
    await expectTokenError("jeton-inconnu-factice", "TOKEN_INVALID");
  });

  it("refuse un jeton expiré et conserve son empreinte", async () => {
    const userId = await createAccount("expiration");
    const token = await issue(userId);
    await database.db
      .update(accountConfirmationTokens)
      .set({ expiresAt: new Date("2000-01-01T00:00:00.000Z") })
      .where(eq(accountConfirmationTokens.userId, userId));
    const before = await tokensFor(userId);
    await expectTokenError(token, "TOKEN_EXPIRED");
    assert.deepEqual(await tokensFor(userId), before);
    assert.equal((await accountFor(userId)).confirmed, false);
  });

  it("refuse le jeton à l'instant exact de son expiration", async () => {
    const userId = await createAccount("limite-expiration");
    const token = await issue(userId);
    await database.db
      .update(accountConfirmationTokens)
      .set({ expiresAt: new Date("2030-01-02T03:04:05.678Z") })
      .where(eq(accountConfirmationTokens.userId, userId));
    // Horloge contrôlée uniquement dans la base de cette suite.
    await database.db.execute(sql`
      CREATE FUNCTION public.clock_timestamp() RETURNS timestamptz
      LANGUAGE sql VOLATILE
      AS $$ SELECT TIMESTAMPTZ '2030-01-02 03:04:05.678+00' $$
    `);
    try {
      await expectTokenError(token, "TOKEN_EXPIRED");
      assert.equal((await accountFor(userId)).confirmed, false);
    } finally {
      await database.db.execute(sql`DROP FUNCTION public.clock_timestamp()`);
    }
  });

  it("préserve le jeton à 59,999 secondes et le renouvelle à 60 secondes", async () => {
    const userId = await createAccount("remplacement");
    const first = await issue(userId);
    const clock = new Date("2030-01-02T03:04:05.678Z");
    // Horloge contrôlée uniquement dans la base de cette suite.
    await database.db.execute(sql`
      CREATE FUNCTION public.clock_timestamp() RETURNS timestamptz
      LANGUAGE sql VOLATILE
      AS $$ SELECT TIMESTAMPTZ '2030-01-02 03:04:05.678+00' $$
    `);
    try {
      await database.db
        .update(accountConfirmationTokens)
        .set({ createdAt: new Date(clock.getTime() - 59_999) })
        .where(eq(accountConfirmationTokens.userId, userId));
      const before = await tokensFor(userId);
      assert.equal(await service.resend(userId), null);
      assert.deepEqual(await tokensFor(userId), before);

      await database.db
        .update(accountConfirmationTokens)
        .set({ createdAt: new Date(clock.getTime() - 60_000) })
        .where(eq(accountConfirmationTokens.userId, userId));
      const second = await service.resend(userId);
      assert.ok(second);
      assert.notEqual(first, second);
      const [row] = await tokensFor(userId);
      assert.equal(
        row.tokenHash,
        createHash("sha256").update(second).digest("hex"),
      );
      assert.deepEqual(row.createdAt, clock);
      assert.equal(row.expiresAt.getTime() - clock.getTime(), 86_400_000);
      await expectTokenError(first, "TOKEN_INVALID");
      await service.confirm(second);
      assert.deepEqual(await tokensFor(userId), []);
    } finally {
      await database.db.execute(sql`DROP FUNCTION public.clock_timestamp()`);
    }
  });

  it("renvoie un jeton sans émission précédente et le préserve lors de l'émission initiale", async () => {
    const userId = await createAccount("renvoi-sans-jeton");
    const token = await service.resend(userId);
    assert.ok(token);
    const before = await tokensFor(userId);
    assert.equal(before.length, 1);
    assert.equal(await service.issue(userId), null);
    assert.deepEqual(await tokensFor(userId), before);
    await service.confirm(token);
  });

  it("ne produit qu'un lien utilisable si l'émission initiale et le renvoi sont concurrents", async () => {
    const userId = await createAccount("emission-et-renvoi");
    const outcomes = await Promise.all([
      service.issue(userId),
      service.resend(userId),
    ]);
    const tokens = outcomes.filter((token) => token !== null);
    assert.equal(tokens.length, 1);
    await service.confirm(tokens[0]);
  });

  it("n'accepte qu'une des deux confirmations concurrentes", async () => {
    const userId = await createAccount("confirmation-concurrente");
    const token = await issue(userId);
    const outcomes = await Promise.allSettled([
      service.confirm(token),
      service.confirm(token),
    ]);
    assert.equal(
      outcomes.filter(({ status }) => status === "fulfilled").length,
      1,
    );
    const rejected = outcomes.find(({ status }) => status === "rejected");
    assert.ok(rejected?.status === "rejected");
    assertTokenError(rejected.reason, "TOKEN_INVALID");
    assert.equal((await accountFor(userId)).confirmed, true);
    assert.deepEqual(await tokensFor(userId), []);
  });

  it("n'accepte qu'un des deux renvois concurrents", async () => {
    const userId = await createAccount("remplacement-concurrent");
    const initial = await issue(userId);
    await ageToken(userId);
    const results = await Promise.all([
      service.resend(userId),
      service.resend(userId),
    ]);
    const tokens = results.filter((token) => token !== null);
    assert.equal(tokens.length, 1);
    assert.equal((await tokensFor(userId)).length, 1);
    await expectTokenError(initial, "TOKEN_INVALID");
    await service.confirm(tokens[0]);
  });

  it("sérialise la confirmation concurrente avec un remplacement", async () => {
    const userId = await createAccount("confirmation-et-remplacement");
    const token = await issue(userId);
    await ageToken(userId);
    const [confirmation, replacement] = await Promise.allSettled([
      service.confirm(token),
      service.resend(userId),
    ]);
    assert.equal(replacement.status, "fulfilled");
    if (confirmation.status === "fulfilled") {
      assert.equal(replacement.value, null);
    } else {
      assertTokenError(confirmation.reason, "TOKEN_INVALID");
      assert.ok(replacement.value);
      assert.equal((await accountFor(userId)).confirmed, false);
      await service.confirm(replacement.value);
    }
    assert.equal((await accountFor(userId)).confirmed, true);
    assert.deepEqual(await tokensFor(userId), []);
  });

  it("relit l'expiration après avoir attendu le verrou du compte", async () => {
    const userId = await createAccount("expiration-apres-verrou");
    const token = await issue(userId);
    assert.ok(observerPool);
    const locker = await observerPool.connect();
    let confirmation: Promise<void> | undefined;
    try {
      await locker.query("BEGIN");
      await locker.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [
        userId,
      ]);
      confirmation = expectTokenError(token, "TOKEN_EXPIRED");
      void confirmation.catch(() => undefined);
      // Attend le blocage observé par PostgreSQL avant de rendre le jeton expiré.
      const deadline = Date.now() + 5_000;
      for (;;) {
        const {
          rows: [state],
        } = await locker.query<{ blocked: boolean }>(
          `SELECT EXISTS (
             SELECT 1 FROM pg_locks
             WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid))
           ) AS blocked`,
        );
        if (state.blocked) {
          break;
        }
        assert.ok(
          Date.now() < deadline,
          "La confirmation n'attend pas le verrou",
        );
        await setTimeout(10);
      }
      await locker.query(
        "UPDATE account_confirmation_tokens SET expires_at = clock_timestamp() WHERE user_id = $1",
        [userId],
      );
      await locker.query("COMMIT");
    } finally {
      await locker.query("ROLLBACK");
      locker.release();
      await confirmation;
    }
    assert.equal((await accountFor(userId)).confirmed, false);
    assert.equal((await tokensFor(userId)).length, 1);
  });

  it("annule les changements si la suppression du jeton échoue", async () => {
    const userId = await createAccount("annulation");
    const token = await issue(userId);
    const accountBefore = await accountFor(userId);
    const tokensBefore = await tokensFor(userId);
    await database.db.execute(sql`
      CREATE FUNCTION reject_confirmation_delete() RETURNS trigger
      LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'échec PostgreSQL factice'; END; $$
    `);
    await database.db.execute(sql`
      CREATE TRIGGER reject_confirmation_delete
      BEFORE DELETE ON account_confirmation_tokens
      FOR EACH ROW EXECUTE FUNCTION reject_confirmation_delete()
    `);
    try {
      await assert.rejects(service.confirm(token), (error: unknown) => {
        assertTokenError(error, "INTERNAL_ERROR", 500);
        return true;
      });
      await postConfirmation(token)
        .expect(500)
        .expect({ code: "INTERNAL_ERROR", message: "Internal error" });
      assert.deepEqual(await accountFor(userId), accountBefore);
      assert.deepEqual(await tokensFor(userId), tokensBefore);
    } finally {
      await database.db.execute(sql`
        DROP TRIGGER reject_confirmation_delete ON account_confirmation_tokens
      `);
      await database.db.execute(
        sql`DROP FUNCTION reject_confirmation_delete()`,
      );
    }
  });
});
