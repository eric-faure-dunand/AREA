// Vérifie l'inscription, la connexion et les sessions sur PostgreSQL.
import "reflect-metadata";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import { setTimeout } from "node:timers/promises";
import { HttpException, INestApplication, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, TestingModule } from "@nestjs/testing";
import { count, eq, or, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { jwtVerify, SignJWT } from "jose";
import { Pool } from "pg";
import request from "supertest";
import type { App } from "supertest/types";
import {
  accountConfirmationTokens,
  externalIdentities,
  sessionRefreshTokens,
  sessions,
  users,
} from "../../db/schema";
import { AppModule } from "../../src/app.module";
import { AuthService } from "../../src/auth/auth.service";
import { CurrentUserService } from "../../src/auth/currentUser.service";
import { LoginDto } from "../../src/auth/dto/login.dto";
import { RegisterDto } from "../../src/auth/dto/register.dto";
import { RegisteredUserDto } from "../../src/auth/dto/registeredUser.dto";
import { PasswordService } from "../../src/auth/password/password.service";
import { SessionService } from "../../src/auth/session/session.service";
import { SessionAccessTokenService } from "../../src/auth/session/sessionAccessToken.service";
import { SessionAuthenticationService } from "../../src/auth/session/sessionAuthentication.service";
import { CredentialEncryptionService } from "../../src/credentialEncryption/credentialEncryption.service";
import { DatabaseService } from "../../src/database/database.service";
import { MailService } from "../../src/mail/mail.service";
import { ServiceConnectionsService } from "../../src/serviceConnections/serviceConnections.service";

const PASSWORD = "  Mot de Passe É\u{1F510}  ";
const SIGNING_KEY = Buffer.alloc(32, 0x22);
const REGISTER_PATH = "/api/auth/register";
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** Champs d'une inscription, en objet simple : corps HTTP ou base d'un DTO. */
type RegistrationFields = Pick<RegisterDto, keyof RegisterDto>;

function assertConflict(error: unknown, code: string): void {
  assert.ok(error instanceof HttpException);
  assert.equal(error.getStatus(), 409);
  const message =
    code === "EMAIL_TAKEN" ? "Email already taken" : "Username already taken";
  assert.deepEqual(error.getResponse(), { code, message });
  assert.equal(error.cause, undefined);
}

describe("Comptes locaux sur PostgreSQL", () => {
  let moduleRef: TestingModule;
  let app: INestApplication<App>;
  let auth: AuthService;
  let database: DatabaseService;
  let passwords: PasswordService;
  let sessionService: SessionService;
  let accessTokens: SessionAccessTokenService;
  const sendText = mock.fn<MailService["sendText"]>(() => Promise.resolve());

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
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          DATABASE_URL: url.href,
          WEB_ORIGIN: "https://web.example.test",
          SESSION_SIGNING_KEY: SIGNING_KEY.toString("base64url"),
          TOKEN_ENCRYPTION_KEYS: `k1:${randomBytes(32).toString("base64url")}`,
          TOKEN_ENCRYPTION_ACTIVE_KEY: "k1",
        }),
      )
      .overrideProvider(MailService)
      .useValue({ sendText })
      .compile();
    auth = moduleRef.get(AuthService);
    database = moduleRef.get(DatabaseService);
    passwords = moduleRef.get(PasswordService);
    sessionService = moduleRef.get(SessionService);
    accessTokens = moduleRef.get(SessionAccessTokenService);
    await migrate(database.db, { migrationsFolder: "db/migrations" });
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- before peut échouer avant de créer l'application, voire le module.
    await (app ?? moduleRef)?.close();
  });

  beforeEach(() => {
    sendText.mock.resetCalls();
  });

  function registration(
    username: string,
    locale: RegisterDto["locale"] = "fr",
  ): RegistrationFields {
    return {
      username,
      email: `${username.toLowerCase()}@example.test`,
      password: PASSWORD,
      locale,
    };
  }

  /** Appelle le service avec une instance, comme le fait le pipe de validation. */
  function register(fields: RegistrationFields): Promise<RegisteredUserDto> {
    return auth.register(Object.assign(new RegisterDto(), fields));
  }

  it("envoie le jeton à l'adresse normalisée et confirme le compte avec le lien reçu", async () => {
    const input = registration("HttpConfirmation");
    const server = request(app.getHttpServer());
    const created = await server
      .post(REGISTER_PATH)
      .send({ ...input, email: ` ${input.email.toUpperCase()} ` })
      .expect(201);
    const { id } = created.body as RegisteredUserDto;
    assert.deepEqual(created.body, { id, email: input.email });
    assert.equal(sendText.mock.callCount(), 1);
    const [email] = sendText.mock.calls[0].arguments;
    assert.equal(email.to, input.email);
    const link = email.text
      .split("\n")
      .find((line) => line.startsWith("https://"));
    assert.ok(link);
    const token = new URLSearchParams(new URL(link).hash.slice(1)).get("token");
    assert.ok(token);
    const [storedToken] = await database.db
      .select()
      .from(accountConfirmationTokens)
      .where(eq(accountConfirmationTokens.userId, id));
    assert.equal(
      storedToken.tokenHash,
      createHash("sha256").update(token).digest("hex"),
    );

    await server.post("/api/auth/confirm").send({ token }).expect(204);
    const [account] = await database.db
      .select()
      .from(users)
      .where(eq(users.id, id));
    assert.equal(account.confirmed, true);
  });

  it("conserve le compte et l'empreinte si l'envoi SMTP échoue", async (context) => {
    const warn = context.mock.method(Logger.prototype, "warn", () => undefined);
    const input = registration("HttpSmtpFailure");
    sendText.mock.mockImplementationOnce(() =>
      Promise.reject(new Error("Détail SMTP sensible factice")),
    );
    const created = await request(app.getHttpServer())
      .post(REGISTER_PATH)
      .send(input)
      .expect(201);
    const { id } = created.body as RegisteredUserDto;
    assert.deepEqual(created.body, { id, email: input.email });
    const [account] = await database.db
      .select()
      .from(users)
      .where(eq(users.id, id));
    assert.equal(account.confirmed, false);
    const tokens = await database.db
      .select()
      .from(accountConfirmationTokens)
      .where(eq(accountConfirmationTokens.userId, id));
    assert.equal(tokens.length, 1);
    assert.equal(sendText.mock.callCount(), 1);
    assert.deepEqual(
      warn.mock.calls.map(({ arguments: args }) => args),
      [["Impossible d’envoyer la confirmation après inscription."]],
    );
  });

  it("crée un compte non confirmé avec un hash Argon2id vérifiable et la locale choisie", async () => {
    for (const locale of ["fr", "en"] as const) {
      const input = registration(`Local-${locale}`, locale);
      const account = await register(input);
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
    const { id } = await register(input);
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
      await assert.rejects(register(duplicate), (error: unknown) => {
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
    await register(first);
    await register(second);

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
    first: RegistrationFields,
    second: RegistrationFields,
    code: string,
  ): Promise<void> {
    const results = await Promise.allSettled([
      register(first),
      register(second),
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

  it("crée les comptes fr et en via la route d'inscription", async () => {
    for (const locale of ["fr", "en"] as const) {
      const username = `Http-${locale}`;
      const email = `http-${locale}@example.test`;
      const response = await request(app.getHttpServer())
        .post(REGISTER_PATH)
        .send({
          email: `  ${email.toUpperCase()}  `,
          username: `  ${username}  `,
          password: PASSWORD,
          locale,
        })
        .expect(201);
      const body = response.body as RegisteredUserDto;
      assert.equal(typeof body.id, "string");
      assert.match(body.id, UUID);
      assert.deepEqual(body, { id: body.id, email });

      const [stored] = await database.db
        .select()
        .from(users)
        .where(eq(users.id, body.id));
      assert.ok(stored);
      assert.equal(stored.email, email);
      assert.equal(stored.username, username);
      assert.equal(stored.locale, locale);
      assert.equal(stored.confirmed, false);
      assert.ok(stored.passwordHash);
      assert.match(stored.passwordHash, /^\$argon2id\$/);
      assert.equal(stored.passwordHash.includes(PASSWORD), false);
      assert.equal(await passwords.verify(PASSWORD, stored.passwordHash), true);
    }
  });

  it("ne crée aucun compte HTTP supplémentaire après un doublon ou une entrée invalide", async () => {
    const input = registration("HttpInitial");
    const server = request(app.getHttpServer());
    const created = await server.post(REGISTER_PATH).send(input).expect(201);
    const body = created.body as RegisteredUserDto;
    const [initial] = await database.db
      .select()
      .from(users)
      .where(eq(users.id, body.id));
    assert.ok(initial);
    const before = await database.db.select({ total: count() }).from(users);
    assert.equal(sendText.mock.callCount(), 1);

    await server
      .post(REGISTER_PATH)
      .send({
        ...input,
        email: ` ${input.email.toUpperCase()} `,
        username: "HttpAutre",
      })
      .expect(409)
      .expect({ code: "EMAIL_TAKEN", message: "Email already taken" });
    await server
      .post(REGISTER_PATH)
      .send({ ...input, email: "http-autre@example.test" })
      .expect(409)
      .expect({ code: "USERNAME_TAKEN", message: "Username already taken" });
    await server
      .post(REGISTER_PATH)
      .send({ ...registration("HttpInvalide"), confirmed: true })
      .expect(400)
      .expect({ code: "VALIDATION_ERROR", message: "Invalid request" });

    assert.equal(sendText.mock.callCount(), 1);
    assert.deepEqual(
      await database.db.select({ total: count() }).from(users),
      before,
    );
    assert.deepEqual(
      await database.db.select().from(users).where(eq(users.id, body.id)),
      [initial],
    );
  });

  for (const sharedField of ["email", "username"] as const) {
    it(`ne crée qu'un compte HTTP pour deux inscriptions concurrentes avec le même ${sharedField}`, async () => {
      const first = registration(`HttpConcurrent-${sharedField}`);
      const second = {
        ...registration(`HttpAutre-${sharedField}`),
        [sharedField]: first[sharedField],
      };
      const server = request(app.getHttpServer());
      const responses = await Promise.all([
        server.post(REGISTER_PATH).send(first),
        server.post(REGISTER_PATH).send(second),
      ]);
      assert.deepEqual(
        responses.map((response) => response.status).sort(),
        [201, 409],
      );
      const success = responses.find((response) => response.status === 201);
      const conflict = responses.find((response) => response.status === 409);
      assert.ok(success && conflict);
      assert.deepEqual(
        conflict.body,
        sharedField === "email"
          ? { code: "EMAIL_TAKEN", message: "Email already taken" }
          : { code: "USERNAME_TAKEN", message: "Username already taken" },
      );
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
      assert.deepEqual(accounts, [success.body]);
    });
  }

  function verifyLocalCredentials(identifier: string, password = PASSWORD) {
    return auth.verifyLocalCredentials(
      Object.assign(new LoginDto(), { identifier, password }),
    );
  }

  async function expectLoginError(
    operation: Promise<unknown>,
    status: number,
    code: string,
    message: string,
  ): Promise<void> {
    await assert.rejects(operation, (error: unknown) => {
      assert.ok(error instanceof HttpException);
      assert.equal(error.getStatus(), status);
      assert.deepEqual(error.getResponse(), { code, message });
      return true;
    });
  }

  it("connecte par email normalisé ou username exact en préservant le mot de passe", async () => {
    const [account] = await database.db
      .insert(users)
      .values({
        email: "local-login@example.test",
        username: "LocalLogin",
        passwordHash: await passwords.hash(PASSWORD),
        confirmed: true,
      })
      .returning({ id: users.id });

    assert.deepEqual(
      await verifyLocalCredentials("  LOCAL-LOGIN@EXAMPLE.TEST  "),
      account,
    );
    assert.deepEqual(await verifyLocalCredentials("  LocalLogin  "), account);
    for (const [identifier, password] of [
      ["locallogin", PASSWORD],
      ["LocalLogin", PASSWORD.trim()],
    ]) {
      await expectLoginError(
        verifyLocalCredentials(identifier, password),
        401,
        "INVALID_CREDENTIALS",
        "Invalid credentials",
      );
    }
  });

  it("réserve les identifiants au format email à la recherche par email", async () => {
    const collision = "login-collision@example.test";
    const usernamePassword = "Mot de passe fictif du username";
    const [emailAccount] = await database.db
      .insert(users)
      .values([
        {
          email: collision,
          username: "LoginCollision",
          passwordHash: await passwords.hash(PASSWORD),
          confirmed: true,
        },
        {
          email: "login-other@example.test",
          username: collision,
          passwordHash: await passwords.hash(usernamePassword),
          confirmed: true,
        },
        {
          email: "login-orphan-owner@example.test",
          username: "login-orphan@example.test",
          passwordHash: await passwords.hash(PASSWORD),
          confirmed: true,
        },
      ])
      .returning({ id: users.id });

    assert.deepEqual(await verifyLocalCredentials(collision), emailAccount);
    await expectLoginError(
      verifyLocalCredentials(collision, usernamePassword),
      401,
      "INVALID_CREDENTIALS",
      "Invalid credentials",
    );
    await expectLoginError(
      verifyLocalCredentials("login-orphan@example.test"),
      401,
      "INVALID_CREDENTIALS",
      "Invalid credentials",
    );
  });

  it("renvoie le même 401 pour un compte inconnu, OIDC seul ou un mauvais mot de passe", async () => {
    const [oidcAccount] = await database.db
      .insert(users)
      .values([
        {
          email: "login-oidc@example.test",
          username: "LoginOidc",
          confirmed: true,
        },
        {
          email: "login-pending@example.test",
          username: "LoginPending",
          passwordHash: await passwords.hash(PASSWORD),
        },
      ])
      .returning({ id: users.id });
    await database.db.insert(externalIdentities).values({
      userId: oidcAccount.id,
      provider: "google",
      sub: "local-login-oidc-fixture",
    });

    for (const identifier of ["UnknownLogin", "LoginOidc", "LoginPending"]) {
      await expectLoginError(
        verifyLocalCredentials(identifier, "Mot de passe incorrect"),
        401,
        "INVALID_CREDENTIALS",
        "Invalid credentials",
      );
    }
    await expectLoginError(
      verifyLocalCredentials("LoginPending"),
      403,
      "ACCOUNT_NOT_CONFIRMED",
      "Account not confirmed",
    );
  });

  it("ouvre une session HTTP et retourne le profil public", async () => {
    const [account] = await database.db
      .insert(users)
      .values({
        email: "http-login@example.test",
        username: "HttpLogin",
        passwordHash: await passwords.hash(PASSWORD),
        confirmed: true,
      })
      .returning();
    await database.db.insert(externalIdentities).values({
      userId: account.id,
      provider: "google",
      sub: "subject-factice-prive",
    });
    const input = {
      identifier: " HTTP-LOGIN@EXAMPLE.TEST ",
      password: PASSWORD,
    };
    const user = {
      id: account.id,
      email: account.email,
      username: account.username,
      identities: [{ provider: "google" }],
    };
    await request(app.getHttpServer())
      .post("/api/auth/login")
      .set("Origin", "https://web.example.test")
      .send(input)
      .expect(200)
      .expect({ user });

    const response = await request(app.getHttpServer())
      .post("/api/auth/login")
      .set("X-Area-Client", "mobile")
      .send(input)
      .expect(200);
    const body = response.body as {
      user: typeof user;
      tokens: { accessToken: string; refreshToken: string; expiresIn: number };
    };
    assert.deepEqual(body.user, user);
    assert.deepEqual(Object.keys(body).sort(), ["tokens", "user"]);
    assert.deepEqual(Object.keys(body.tokens).sort(), [
      "accessToken",
      "expiresIn",
      "refreshToken",
    ]);
    const identity = await accessTokens.verify(body.tokens.accessToken);
    assert.ok(identity);
    assert.equal(identity.userId, account.id);
    const [refresh] = await database.db
      .select()
      .from(sessionRefreshTokens)
      .where(eq(sessionRefreshTokens.sessionId, identity.sessionId));
    assert.equal(
      refresh.tokenHash,
      createHash("sha256").update(body.tokens.refreshToken).digest("hex"),
    );
  });

  async function createSessionUser(username: string): Promise<string> {
    const [user] = await database.db
      .insert(users)
      .values({ email: `${username}@example.test`, username, confirmed: true })
      .returning({ id: users.id });
    return user.id;
  }

  it("crée des sessions distinctes et ne stocke que les empreintes des jetons de rafraîchissement", async () => {
    const userId = await createSessionUser("session-issue");
    const issued = await Promise.all([
      sessionService.issue(userId),
      sessionService.issue(userId),
    ]);
    const identities = await Promise.all(
      issued.map(({ accessToken }) => accessTokens.verify(accessToken)),
    );
    assert.notEqual(issued[0].refreshToken, issued[1].refreshToken);
    assert.notEqual(identities[0]?.sessionId, identities[1]?.sessionId);

    for (const [{ refreshToken, expiresIn }, identity] of [
      [issued[0], identities[0]],
      [issued[1], identities[1]],
    ] as const) {
      assert.ok(identity);
      assert.equal(identity.userId, userId);
      assert.equal(expiresIn, 900);
      const refreshBytes = Buffer.from(refreshToken, "base64url");
      assert.equal(refreshBytes.length, 32);
      assert.equal(refreshBytes.toString("base64url"), refreshToken);
      const [session] = await database.db
        .select()
        .from(sessions)
        .where(eq(sessions.id, identity.sessionId));
      assert.equal(session.userId, userId);
      assert.equal(
        session.expiresAt.getTime() - session.createdAt.getTime(),
        30 * 24 * 60 * 60 * 1_000,
      );
      assert.equal(session.revokedAt, null);
      const [stored] = await database.db
        .select()
        .from(sessionRefreshTokens)
        .where(eq(sessionRefreshTokens.sessionId, session.id));
      assert.deepEqual(stored, {
        id: stored.id,
        sessionId: session.id,
        tokenHash: createHash("sha256").update(refreshToken).digest("hex"),
        createdAt: session.createdAt,
        consumedAt: null,
      });
    }
  });

  it("ne persiste aucune session si la clé de signature est invalide", async () => {
    const userId = await createSessionUser("session-invalid-key");
    const invalidAccessTokens = new SessionAccessTokenService(
      new ConfigService({ SESSION_SIGNING_KEY: "clé-factice-invalide" }),
    );
    const service = new SessionService(
      database,
      invalidAccessTokens,
      moduleRef.get(CurrentUserService),
    );

    await expectLoginError(
      service.issue(userId),
      500,
      "INTERNAL_ERROR",
      "Internal error",
    );
    assert.deepEqual(
      await database.db
        .select()
        .from(sessions)
        .where(eq(sessions.userId, userId)),
      [],
    );
  });

  it("annule les deux insertions si la signature échoue et masque le détail", async (context) => {
    const userId = await createSessionUser("session-sign-failure");
    let sessionId: string | undefined;
    context.mock.method(
      accessTokens,
      "sign",
      async (identity: Parameters<SessionAccessTokenService["sign"]>[0]) => {
        sessionId = identity.sessionId;
        return Promise.reject(new Error("clé-factice-sensible"));
      },
    );

    await expectLoginError(
      sessionService.issue(userId),
      500,
      "INTERNAL_ERROR",
      "Internal error",
    );
    assert.ok(sessionId);
    assert.deepEqual(
      await database.db
        .select()
        .from(sessions)
        .where(eq(sessions.userId, userId)),
      [],
    );
    assert.deepEqual(
      await database.db
        .select()
        .from(sessionRefreshTokens)
        .where(eq(sessionRefreshTokens.sessionId, sessionId)),
      [],
    );
  });

  it("annule la création si PostgreSQL refuse l'empreinte", async () => {
    const userId = await createSessionUser("session-write-failure");
    // Ce contrôle temporaire ne touche qu'à la base privée de cette suite.
    await database.db.execute(sql`
      alter table session_refresh_tokens
        add constraint ck_test_reject_refresh_insert check (false) not valid
    `);
    try {
      await expectLoginError(
        sessionService.issue(userId),
        500,
        "INTERNAL_ERROR",
        "Internal error",
      );
      assert.deepEqual(
        await database.db
          .select()
          .from(sessions)
          .where(eq(sessions.userId, userId)),
        [],
      );
    } finally {
      await database.db.execute(sql`
        alter table session_refresh_tokens drop constraint ck_test_reject_refresh_insert
      `);
    }
  });

  describe("Sessions sur PostgreSQL", () => {
    async function openSession(username: string) {
      const userId = await createSessionUser(username);
      const tokens = await sessionService.issue(userId);
      const identity = await accessTokens.verify(tokens.accessToken);
      assert.ok(identity);
      return {
        userId,
        sessionId: identity.sessionId,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };
    }

    async function readSession(sessionId: string) {
      const [session] = await database.db
        .select()
        .from(sessions)
        .where(eq(sessions.id, sessionId));
      const tokens = await database.db
        .select()
        .from(sessionRefreshTokens)
        .where(eq(sessionRefreshTokens.sessionId, sessionId))
        .orderBy(sessionRefreshTokens.createdAt);
      return { session, tokens };
    }

    function expectExpired(refreshToken: string) {
      return expectLoginError(
        sessionService.refresh(refreshToken),
        401,
        "SESSION_EXPIRED",
        "Session expired",
      );
    }

    function expiredJwt(sessionId: string, userId: string) {
      const now = Math.floor(Date.now() / 1_000);
      return new SignJWT({ sid: sessionId })
        .setProtectedHeader({ alg: "HS256", typ: "area-access+jwt" })
        .setIssuer("area")
        .setAudience("area-api")
        .setSubject(userId)
        .setIssuedAt(now - 900)
        .setExpirationTime(now - 1)
        .sign(SIGNING_KEY);
    }

    describe("Vérification des sessions actives", () => {
      function authenticate(accessToken: string) {
        return moduleRef.get(SessionAuthenticationService).authenticate({
          authorization: `Bearer ${accessToken}`,
        });
      }

      function expectDenied(accessToken: string) {
        return expectLoginError(
          authenticate(accessToken),
          401,
          "UNAUTHENTICATED",
          "Unauthenticated",
        );
      }

      it("identifie la même session par cookie ou Bearer sans modifier les empreintes", async () => {
        const { userId, sessionId, accessToken, refreshToken } =
          await openSession("active-session");
        const before = await readSession(sessionId);
        const cookie = `area_session=${accessToken}; area_refresh=${refreshToken}`;
        const service = moduleRef.get(SessionAuthenticationService);
        assert.deepEqual(await service.authenticate({ cookie }), {
          userId,
          sessionId,
        });
        assert.deepEqual(await authenticate(accessToken), {
          userId,
          sessionId,
        });
        await expectLoginError(
          service.authenticate({ cookie: `area_refresh=${refreshToken}` }),
          401,
          "UNAUTHENTICATED",
          "Unauthenticated",
        );
        await expectDenied(refreshToken);
        assert.deepEqual(await readSession(sessionId), before);
      });

      it("refuse un JWT expiré, une session inconnue et un compte différent du titulaire", async () => {
        const { userId, sessionId, accessToken } =
          await openSession("active-owner");
        const other = await createSessionUser("active-other");
        await expectDenied(await expiredJwt(sessionId, userId));
        for (const identity of [
          { userId: other, sessionId },
          { userId, sessionId: "9d36216b-9a40-4f3e-bba4-7a8a2e701577" },
        ]) {
          const signed = await accessTokens.sign(
            identity,
            new Date(Date.now() + 60_000),
          );
          await expectDenied(signed.accessToken);
        }
        assert.deepEqual(await authenticate(accessToken), {
          userId,
          sessionId,
        });
      });

      it("refuse un JWT encore valide après révocation, expiration ou suppression de la session", async () => {
        const first = await openSession("active-revoked");
        const other = await sessionService.issue(first.userId);
        await sessionService.revoke({ refreshToken: first.refreshToken });
        await expectDenied(first.accessToken);
        assert.equal(
          (await authenticate(other.accessToken)).userId,
          first.userId,
        );

        const expired = await openSession("active-expired");
        await database.db
          .update(sessions)
          .set({
            createdAt: sql`clock_timestamp() - interval '30 days'`,
            expiresAt: sql`clock_timestamp()`,
          })
          .where(eq(sessions.id, expired.sessionId));
        await expectDenied(expired.accessToken);

        const removed = await openSession("active-removed");
        await database.db.delete(users).where(eq(users.id, removed.userId));
        await expectDenied(removed.accessToken);
      });
    });

    describe("GET /api/me", () => {
      const denied = { code: "UNAUTHENTICATED", message: "Unauthenticated" };

      function me() {
        return request(app.getHttpServer()).get("/api/me");
      }

      it("refuse les preuves absentes, invalides ou expirées avant de charger le profil", async (context) => {
        const { sessionId, userId, refreshToken } =
          await openSession("me-invalid");
        const expired = await expiredJwt(sessionId, userId);
        const load = context.mock.method(
          moduleRef.get(CurrentUserService),
          "load",
        );
        await me().expect(401).expect(denied);
        await me()
          .set("Cookie", `area_refresh=${refreshToken}`)
          .expect(401)
          .expect(denied);
        await me()
          .set("Authorization", "Bearer invalide")
          .expect(401)
          .expect(denied);
        await me()
          .set("Cookie", `area_session=${expired}`)
          .expect(401)
          .expect(denied);
        await me()
          .set("Authorization", `Bearer ${expired}`)
          .expect(401)
          .expect(denied);
        assert.equal(load.mock.callCount(), 0);
      });

      it("retourne uniquement le profil du compte authentifié pour chaque transport", async () => {
        const web = await openSession("me-web");
        const mobile = await openSession("me-mobile");
        await database.db
          .update(users)
          .set({ locale: "fr", passwordHash: await passwords.hash(PASSWORD) })
          .where(eq(users.id, web.userId));
        await database.db.insert(externalIdentities).values({
          userId: web.userId,
          provider: "google",
          sub: "subject-me-prive",
        });
        const cookie = `area_session=${web.accessToken}`;
        const bearer = `Bearer ${mobile.accessToken}`;
        await me()
          .set("Cookie", cookie)
          .query({ userId: mobile.userId })
          .expect(200)
          .expect("Cache-Control", "no-store")
          .expect({
            id: web.userId,
            email: "me-web@example.test",
            username: "me-web",
            identities: [{ provider: "google" }],
          });
        await me()
          .set("Authorization", bearer)
          .query({ userId: web.userId })
          .expect(200)
          .expect("Cache-Control", "no-store")
          .expect({
            id: mobile.userId,
            email: "me-mobile@example.test",
            username: "me-mobile",
            identities: [],
          });
        await me()
          .set("Cookie", cookie)
          .set("Authorization", bearer)
          .expect(400)
          .expect({ code: "VALIDATION_ERROR", message: "Invalid request" });
      });

      it("refuse immédiatement le JWT après déconnexion sans affecter l'autre session", async () => {
        const first = await openSession("me-revoked");
        const other = await sessionService.issue(first.userId);
        const cookie = `area_session=${first.accessToken}`;
        await me().set("Cookie", cookie).expect(200);
        await request(app.getHttpServer())
          .post("/api/auth/logout")
          .set("Origin", "https://web.example.test")
          .set("Cookie", cookie)
          .expect(204);
        await me().set("Cookie", cookie).expect(401).expect(denied);
        await me()
          .set("Authorization", `Bearer ${first.accessToken}`)
          .expect(401)
          .expect(denied);
        await me()
          .set("Authorization", `Bearer ${other.accessToken}`)
          .expect(200)
          .expect({
            id: first.userId,
            email: "me-revoked@example.test",
            username: "me-revoked",
            identities: [],
          });
      });
    });

    describe("GET /api/services", () => {
      const denied = { code: "UNAUTHENTICATED", message: "Unauthenticated" };

      function services() {
        return request(app.getHttpServer()).get("/api/services");
      }

      it("isole les connexions par session et ne renvoie que les champs publics", async (context) => {
        const web = await openSession("services-web");
        const mobile = await openSession("services-mobile");
        const connections = moduleRef.get(ServiceConnectionsService);
        await connections.replace({
          userId: web.userId,
          serviceId: "discord",
          status: "connected",
          credentials: { webhookUrl: "https://discord.example.test/factice" },
          scopes: ["webhook.incoming"],
          account: "Salon de test",
        });
        await connections.replace({
          userId: web.userId,
          serviceId: "google",
          status: "reconnect_required",
          credentials: {},
          scopes: [],
          account: "Ancien compte",
        });
        const decrypt = context.mock.method(
          moduleRef.get(CredentialEncryptionService),
          "decrypt",
        );
        const before = await connections.listByUser(web.userId);
        const expected = [
          { serviceId: "github", status: "not_connected", account: null },
          { serviceId: "discord", status: "not_connected", account: null },
          { serviceId: "google", status: "not_connected", account: null },
          { serviceId: "instagram", status: "not_connected", account: null },
          { serviceId: "weather", status: "not_required", account: null },
          { serviceId: "nasa", status: "not_required", account: null },
        ];
        await services()
          .set("Cookie", `area_session=${web.accessToken}`)
          .query({ userId: mobile.userId })
          .expect(200)
          .expect("Cache-Control", "no-store")
          .expect([
            expected[0],
            {
              serviceId: "discord",
              status: "connected",
              account: "Salon de test",
            },
            {
              serviceId: "google",
              status: "reconnect_required",
              account: null,
            },
            ...expected.slice(3),
          ]);
        await services()
          .set("Authorization", `Bearer ${mobile.accessToken}`)
          .query({ userId: web.userId })
          .expect(200)
          .expect("Cache-Control", "no-store")
          .expect(expected);
        assert.equal(decrypt.mock.callCount(), 0);
        assert.deepEqual(await connections.listByUser(web.userId), before);
      });

      it("refuse les preuves absentes, invalides, expirées ou révoquées avant la lecture", async (context) => {
        const session = await openSession("services-refus");
        const expired = await expiredJwt(session.sessionId, session.userId);
        const read = context.mock.method(
          moduleRef.get(ServiceConnectionsService),
          "listByUser",
        );
        await services().expect(401).expect(denied);
        await services()
          .set("Cookie", `area_refresh=${session.refreshToken}`)
          .expect(401)
          .expect(denied);
        await services()
          .set("Authorization", "Bearer invalide")
          .expect(401)
          .expect(denied);
        await services()
          .set("Cookie", `area_session=${expired}`)
          .expect(401)
          .expect(denied);
        await services()
          .set("Cookie", `area_session=${session.accessToken}`)
          .set("Authorization", `Bearer ${session.accessToken}`)
          .expect(400)
          .expect({ code: "VALIDATION_ERROR", message: "Invalid request" });
        await sessionService.revoke({ refreshToken: session.refreshToken });
        await services()
          .set("Authorization", `Bearer ${session.accessToken}`)
          .expect(401)
          .expect(denied);
        assert.equal(read.mock.callCount(), 0);
      });

      it("conserve l'erreur générique de lecture des connexions", async (context) => {
        const session = await openSession("services-erreur");
        const connections = moduleRef.get(ServiceConnectionsService);
        context.mock.method(connections, "listByUser", () =>
          Promise.reject(
            new HttpException(
              { code: "INTERNAL_ERROR", message: "Internal error" },
              500,
            ),
          ),
        );
        await services()
          .set("Authorization", `Bearer ${session.accessToken}`)
          .expect(500)
          .expect({ code: "INTERNAL_ERROR", message: "Internal error" });
      });
    });

    describe("POST /api/auth/logout", () => {
      const denied = { code: "UNAUTHENTICATED", message: "Unauthenticated" };

      function logout() {
        return request(app.getHttpServer())
          .post("/api/auth/logout")
          .expect("Cache-Control", "no-store");
      }

      function mobile() {
        return logout().set("X-Area-Client", "mobile");
      }

      it("révoque la session web avec un JWT expiré et le refresh courant sans émettre de jeton", async (context) => {
        const { sessionId, userId, refreshToken } =
          await openSession("logout-web");
        const other = await sessionService.issue(userId);
        const expired = await expiredJwt(sessionId, userId);
        const before = await readSession(sessionId);
        const sign = context.mock.method(accessTokens, "sign");
        const response = await logout()
          .set("Origin", "https://web.example.test")
          .set(
            "Cookie",
            `area_session=${expired}; area_refresh=${refreshToken}`,
          )
          .expect(204);
        assert.equal(response.text, "");
        assert.equal(response.get("Set-Cookie")?.length, 2);
        const after = await readSession(sessionId);
        assert.ok(after.session.revokedAt);
        assert.deepEqual(after.tokens, before.tokens);
        assert.equal(sign.mock.callCount(), 0);
        await request(app.getHttpServer())
          .post("/api/auth/token")
          .set("Origin", "https://web.example.test")
          .set("Cookie", `area_refresh=${refreshToken}`)
          .expect(401)
          .expect({ code: "SESSION_EXPIRED", message: "Session expired" });
        await request(app.getHttpServer())
          .post("/api/auth/token")
          .set("Origin", "https://web.example.test")
          .set("Cookie", `area_refresh=${other.refreshToken}`)
          .expect(200);
      });

      it("accepte chacun des deux cookies web seul", async () => {
        const first = await openSession("logout-web-access");
        const second = await openSession("logout-web-refresh");
        for (const cookie of [
          `area_session=${first.accessToken}`,
          `area_refresh=${second.refreshToken}`,
        ]) {
          await logout()
            .set("Origin", "https://web.example.test")
            .set("Cookie", cookie)
            .expect(204);
        }
        await expectExpired(first.refreshToken);
        await expectExpired(second.refreshToken);
      });

      for (const proof of ["bearer", "refresh", "both", "expired"] as const) {
        it(`révoque la session mobile sans cookie (${proof})`, async () => {
          const { userId, sessionId, accessToken, refreshToken } =
            await openSession(`logout-${proof}`);
          const call = mobile();
          if (proof !== "refresh") {
            const jwt =
              proof === "expired"
                ? await expiredJwt(sessionId, userId)
                : accessToken;
            call.set("Authorization", `Bearer ${jwt}`);
          }
          if (proof !== "bearer") {
            call.send({ refreshToken });
          }
          const response = await call.expect(204);
          assert.equal(response.get("Set-Cookie"), undefined);
          assert.equal(response.text, "");
          const { session, tokens } = await readSession(sessionId);
          assert.ok(session.revokedAt);
          assert.equal(tokens.length, 1);
          await request(app.getHttpServer())
            .post("/api/auth/token")
            .set("X-Area-Client", "mobile")
            .send({ refreshToken })
            .expect(401)
            .expect({ code: "SESSION_EXPIRED", message: "Session expired" });
        });
      }

      it("refuse les preuves manquantes, invalides ou contradictoires sans révoquer de session", async () => {
        const first = await openSession("logout-conflict");
        const other = await sessionService.issue(first.userId);
        const expired = await expiredJwt(first.sessionId, first.userId);
        const current = await sessionService.refresh(first.refreshToken);
        await logout()
          .set("Origin", "https://web.example.test")
          .expect(401)
          .expect(denied);
        await mobile().expect(401).expect(denied);
        await mobile()
          .set("Authorization", `Bearer ${expired}`)
          .expect(401)
          .expect(denied);
        await mobile()
          .set("Authorization", "Bearer invalide")
          .send({ refreshToken: other.refreshToken })
          .expect(401)
          .expect(denied);
        await mobile()
          .set("Authorization", `Bearer ${first.accessToken}`)
          .send({ refreshToken: first.refreshToken })
          .expect(401)
          .expect(denied);
        await mobile()
          .set("Authorization", `Bearer ${expired}`)
          .send({ refreshToken: other.refreshToken })
          .expect(401)
          .expect(denied);
        const response = await logout()
          .set("Origin", "https://web.example.test")
          .set(
            "Cookie",
            `area_session=${first.accessToken}; area_refresh=${other.refreshToken}`,
          )
          .expect(401)
          .expect(denied);
        assert.equal(response.get("Set-Cookie"), undefined);
        await sessionService.refresh(current.tokens.refreshToken);
        await sessionService.refresh(other.refreshToken);
      });

      it("refuse la déconnexion après l'échéance absolue de la session", async () => {
        const { sessionId, refreshToken } = await openSession(
          "logout-expired-session",
        );
        await database.db
          .update(sessions)
          .set({
            createdAt: sql`clock_timestamp() - interval '30 days'`,
            expiresAt: sql`clock_timestamp()`,
          })
          .where(eq(sessions.id, sessionId));
        const response = await logout()
          .set("Origin", "https://web.example.test")
          .set("Cookie", `area_refresh=${refreshToken}`)
          .expect(401)
          .expect(denied);
        assert.equal(response.get("Set-Cookie"), undefined);
        assert.equal((await readSession(sessionId)).session.revokedAt, null);
      });
    });

    describe("POST /api/auth/token", () => {
      function mobile(refreshToken: string) {
        return request(app.getHttpServer())
          .post("/api/auth/token")
          .set("X-Area-Client", "mobile")
          .send({ refreshToken })
          .expect("Cache-Control", "no-store");
      }

      function web(refreshToken: string) {
        return request(app.getHttpServer())
          .post("/api/auth/token")
          .set("Origin", "https://web.example.test")
          .set("Cookie", `area_session=expire; area_refresh=${refreshToken}`)
          .expect("Cache-Control", "no-store");
      }

      const expired = { code: "SESSION_EXPIRED", message: "Session expired" };

      it("refuse la rotation dans la dernière fraction de seconde sans consommer le refresh", async (context) => {
        const { sessionId, refreshToken } =
          await openSession("http-last-second");
        const expiresAt = new Date(
          Math.floor(Date.now() / 1_000) * 1_000 + 120_500,
        );
        await database.db
          .update(sessions)
          .set({ expiresAt })
          .where(eq(sessions.id, sessionId));
        const before = await readSession(sessionId);

        // PostgreSQL voit une session active. À la signature, iat et exp
        // tombent dans la même seconde malgré les 500 ms restantes.
        const clock = context.mock.method(
          Date,
          "now",
          () => expiresAt.getTime() - 500,
        );
        const response = await web(refreshToken);
        assert.deepEqual(await readSession(sessionId), before);
        assert.equal(response.get("Set-Cookie"), undefined);
        assert.equal(response.status, 401);
        assert.deepEqual(response.body, expired);

        // Une milliseconde plus tôt, le JWT peut encore couvrir une seconde.
        clock.mock.mockImplementation(() => expiresAt.getTime() - 501);
        const success = await mobile(refreshToken).expect(200);
        const { tokens } = success.body as Awaited<
          ReturnType<SessionService["refresh"]>
        >;
        assert.equal(tokens.expiresIn, 1);
        const { payload } = await jwtVerify(tokens.accessToken, SIGNING_KEY, {
          currentDate: new Date(Date.now()),
        });
        assert.equal(payload.exp, Math.floor(expiresAt.getTime() / 1_000));
        assert.deepEqual(
          (await readSession(sessionId)).session,
          before.session,
        );
      });

      it("borne les deux cookies et le JWT web par l'échéance initiale", async () => {
        const { sessionId, userId, refreshToken } =
          await openSession("http-web");
        const expiresAt = new Date(Date.now() + 120_000);
        await database.db
          .update(sessions)
          .set({ expiresAt })
          .where(eq(sessions.id, sessionId));
        const response = await web(refreshToken)
          .expect(200)
          .expect({
            user: {
              id: userId,
              username: "http-web",
              email: "http-web@example.test",
              identities: [],
            },
          });
        const cookies = response.get("Set-Cookie");
        assert.ok(cookies);
        assert.equal(cookies.length, 2);
        for (const cookie of cookies) {
          const maxAge = Number(/Max-Age=(\d+)/.exec(cookie)?.[1]);
          assert.ok(maxAge > 0 && maxAge <= 120);
        }
        const access = /^area_session=([^;]+)/.exec(cookies[0])?.[1];
        const successor = /^area_refresh=([^;]+)/.exec(cookies[1])?.[1];
        assert.ok(access && successor);
        assert.notEqual(successor, refreshToken);
        const { payload } = await jwtVerify(access, SIGNING_KEY);
        assert.equal(payload.sid, sessionId);
        assert.equal(payload.exp, Math.floor(expiresAt.getTime() / 1_000));
        const { session, tokens } = await readSession(sessionId);
        assert.deepEqual(session.expiresAt, expiresAt);
        assert.equal(tokens.length, 2);
        assert.equal(
          tokens[1].tokenHash,
          createHash("sha256").update(successor).digest("hex"),
        );
        await web(successor).expect(200);
      });

      it("révoque la session sur rejeu mobile et refuse ensuite le successeur", async () => {
        const { userId, sessionId, refreshToken } =
          await openSession("http-mobile");
        const response = await mobile(refreshToken).expect(200);
        assert.equal(response.get("Set-Cookie"), undefined);
        const body = response.body as Awaited<
          ReturnType<SessionService["refresh"]>
        >;
        assert.deepEqual(body, {
          user: {
            id: userId,
            username: "http-mobile",
            email: "http-mobile@example.test",
            identities: [],
          },
          tokens: {
            accessToken: body.tokens.accessToken,
            refreshToken: body.tokens.refreshToken,
            expiresIn: 900,
          },
        });
        assert.deepEqual(await accessTokens.verify(body.tokens.accessToken), {
          userId,
          sessionId,
        });
        assert.notEqual(body.tokens.refreshToken, refreshToken);
        await mobile(refreshToken).expect(401).expect(expired);
        assert.ok((await readSession(sessionId)).session.revokedAt);
        await mobile(body.tokens.refreshToken).expect(401).expect(expired);
      });

      it("refuse les jetons inconnus, expirés ou révoqués sans renouveler les cookies", async () => {
        const { sessionId, refreshToken } = await openSession("http-expired");
        const other = await openSession("http-revoked");
        await sessionService.revoke({ accessToken: other.accessToken });
        await database.db
          .update(sessions)
          .set({
            createdAt: sql`clock_timestamp() - interval '30 days'`,
            expiresAt: sql`clock_timestamp()`,
          })
          .where(eq(sessions.id, sessionId));
        for (const token of ["inconnu", refreshToken, other.refreshToken]) {
          const response = await web(token).expect(401).expect(expired);
          assert.equal(response.get("Set-Cookie"), undefined);
        }
        assert.equal((await readSession(sessionId)).tokens.length, 1);
        assert.equal((await readSession(other.sessionId)).tokens.length, 1);
      });

      it("sérialise deux rotations concurrentes et invalide le seul successeur", async () => {
        const { sessionId, refreshToken } = await openSession("http-race");
        const responses = await Promise.all([
          mobile(refreshToken),
          mobile(refreshToken),
        ]);
        const success = responses.find(({ status }) => status === 200);
        const failure = responses.find(({ status }) => status === 401);
        assert.ok(success && failure);
        assert.deepEqual(failure.body, expired);
        const { session, tokens } = await readSession(sessionId);
        assert.ok(session.revokedAt);
        assert.equal(tokens.length, 2);
        const { tokens: successor } = success.body as {
          tokens: { refreshToken: string };
        };
        await mobile(successor.refreshToken).expect(401).expect(expired);
      });
    });

    it("conserve la session et son échéance et retourne le profil public et les nouveaux jetons", async () => {
      const { userId, sessionId, refreshToken } =
        await openSession("rotation-success");
      const before = await readSession(sessionId);
      const result = await sessionService.refresh(refreshToken);
      assert.deepEqual(result.user, {
        id: userId,
        username: "rotation-success",
        email: "rotation-success@example.test",
        identities: [],
      });
      assert.deepEqual(result.expiresAt, before.session.expiresAt);
      assert.deepEqual(await accessTokens.verify(result.tokens.accessToken), {
        userId,
        sessionId,
      });
      assert.notEqual(result.tokens.refreshToken, refreshToken);
      const after = await readSession(sessionId);
      assert.deepEqual(after.session, before.session);
      assert.equal(after.tokens.length, 2);
      const [consumed, successor] = after.tokens;
      assert.ok(consumed.consumedAt);
      assert.deepEqual(consumed, {
        ...before.tokens[0],
        consumedAt: consumed.consumedAt,
      });
      assert.equal(successor.consumedAt, null);
      assert.equal(
        successor.tokenHash,
        createHash("sha256").update(result.tokens.refreshToken).digest("hex"),
      );
      assert.deepEqual(successor.createdAt, consumed.consumedAt);
      const next = await sessionService.refresh(result.tokens.refreshToken);
      assert.deepEqual(next.expiresAt, before.session.expiresAt);
    });

    it("refuse un jeton inconnu, une session expirée ou révoquée sans modifier les empreintes", async () => {
      const { sessionId, refreshToken } = await openSession(
        "rotation-expiration",
      );
      const original = await readSession(sessionId);
      await expectExpired("jeton-inconnu-factice");
      assert.deepEqual(await readSession(sessionId), original);

      await database.db
        .update(sessions)
        .set({
          createdAt: sql`clock_timestamp() - interval '30 days'`,
          expiresAt: sql`clock_timestamp()`,
        })
        .where(eq(sessions.id, sessionId));
      const expired = await readSession(sessionId);
      await expectExpired(refreshToken);
      assert.deepEqual(await readSession(sessionId), expired);
      await database.db
        .update(sessions)
        .set({
          expiresAt: original.session.expiresAt,
          revokedAt: new Date(),
        })
        .where(eq(sessions.id, sessionId));
      const revoked = await readSession(sessionId);
      await expectExpired(refreshToken);
      assert.deepEqual(await readSession(sessionId), revoked);
    });

    it("révoque la session sur rejeu et préserve une autre session du même compte", async () => {
      const { userId, sessionId, refreshToken } =
        await openSession("rotation-replay");
      const other = await sessionService.issue(userId);
      const { tokens } = await sessionService.refresh(refreshToken);
      await expectExpired(refreshToken);
      const revoked = await readSession(sessionId);
      assert.ok(revoked.session.revokedAt);
      await expectExpired(tokens.refreshToken);
      assert.deepEqual(await readSession(sessionId), revoked);
      assert.equal(
        (await sessionService.refresh(other.refreshToken)).user.id,
        userId,
      );
    });

    it("n'accepte qu'une rotation concurrente et révoque le successeur après rejeu", async () => {
      const { sessionId, refreshToken } = await openSession(
        "rotation-concurrent",
      );
      const results = await Promise.allSettled([
        sessionService.refresh(refreshToken),
        sessionService.refresh(refreshToken),
      ]);
      const success = results.find((result) => result.status === "fulfilled");
      const failure = results.find((result) => result.status === "rejected");
      assert.ok(success && failure);
      assert.ok(failure.reason instanceof HttpException);
      assert.equal(failure.reason.getStatus(), 401);
      assert.deepEqual(failure.reason.getResponse(), {
        code: "SESSION_EXPIRED",
        message: "Session expired",
      });
      const { session, tokens } = await readSession(sessionId);
      assert.ok(session.revokedAt);
      assert.equal(tokens.length, 2);
      assert.equal(
        tokens.filter((token) => token.consumedAt === null).length,
        1,
      );
      await expectExpired(success.value.tokens.refreshToken);
    });

    for (const step of ["signature", "profil"] as const) {
      it(`annule la rotation après un échec de préparation (${step})`, async (context) => {
        const { sessionId, refreshToken } = await openSession(
          `rotation-${step}`,
        );
        const before = await readSession(sessionId);
        const fail = () => Promise.reject(new Error("détail sensible factice"));
        if (step === "signature") {
          context.mock.method(accessTokens, "sign", fail);
        } else {
          context.mock.method(moduleRef.get(CurrentUserService), "load", fail);
        }
        await expectLoginError(
          sessionService.refresh(refreshToken),
          500,
          "INTERNAL_ERROR",
          "Internal error",
        );
        assert.deepEqual(await readSession(sessionId), before);
      });
    }

    it("annule la consommation si PostgreSQL refuse le successeur", async () => {
      const { sessionId, refreshToken } = await openSession("rotation-write");
      const before = await readSession(sessionId);
      await database.db.execute(sql`
        alter table session_refresh_tokens
          add constraint ck_test_rotation_insert check (consumed_at is not null) not valid
      `);
      try {
        await expectLoginError(
          sessionService.refresh(refreshToken),
          500,
          "INTERNAL_ERROR",
          "Internal error",
        );
        assert.deepEqual(await readSession(sessionId), before);
      } finally {
        await database.db.execute(sql`
          alter table session_refresh_tokens drop constraint ck_test_rotation_insert
        `);
      }
      await sessionService.refresh(refreshToken);
    });

    function expectUnauthenticated(
      proofs: Parameters<SessionService["revoke"]>[0],
    ) {
      return expectLoginError(
        sessionService.revoke(proofs),
        401,
        "UNAUTHENTICATED",
        "Unauthenticated",
      );
    }

    it("révoque uniquement la session du JWT et refuse tout rafraîchissement ultérieur", async (context) => {
      const first = await openSession("revoke-access");
      const other = await sessionService.issue(first.userId);
      const before = await readSession(first.sessionId);
      const sign = context.mock.method(accessTokens, "sign");
      await sessionService.revoke({ accessToken: first.accessToken });
      const revoked = await readSession(first.sessionId);
      assert.ok(revoked.session.revokedAt);
      assert.deepEqual(revoked.tokens, before.tokens);
      assert.equal(sign.mock.callCount(), 0);
      await expectExpired(first.refreshToken);
      await expectUnauthenticated({ accessToken: first.accessToken });
      assert.equal(
        (await sessionService.refresh(other.refreshToken)).user.id,
        first.userId,
      );
    });

    it("révoque avec le refresh courant seul ou accompagné d'un JWT expiré cohérent", async () => {
      const first = await openSession("revoke-refresh");
      await sessionService.revoke({ refreshToken: first.refreshToken });
      await expectExpired(first.refreshToken);

      const second = await openSession("revoke-expired-access");
      const other = await sessionService.issue(second.userId);
      const expired = await expiredJwt(second.sessionId, second.userId);
      await expectUnauthenticated({ accessToken: expired });
      await expectUnauthenticated({
        accessToken: expired,
        refreshToken: other.refreshToken,
      });
      assert.equal(
        (await readSession(second.sessionId)).session.revokedAt,
        null,
      );
      await sessionService.revoke({
        accessToken: expired,
        refreshToken: second.refreshToken,
      });
      await expectExpired(second.refreshToken);
      assert.equal((await readSession(second.sessionId)).tokens.length, 1);
      await sessionService.refresh(other.refreshToken);
    });

    it("refuse les preuves manquantes, inconnues ou contradictoires sans révoquer de session", async () => {
      const first = await openSession("revoke-conflict");
      const other = await sessionService.issue(first.userId);
      const anotherAccount = await openSession("revoke-other-account");
      const wrongOwner = await accessTokens.sign(
        { userId: anotherAccount.userId, sessionId: first.sessionId },
        new Date(Date.now() + 60_000),
      );
      const unknown = await accessTokens.sign(
        {
          userId: first.userId,
          sessionId: "9d36216b-9a40-4f3e-bba4-7a8a2e701577",
        },
        new Date(Date.now() + 60_000),
      );
      for (const proofs of [
        {},
        { accessToken: unknown.accessToken },
        { refreshToken: "inconnu" },
        { accessToken: "invalide", refreshToken: first.refreshToken },
        { accessToken: first.accessToken, refreshToken: "inconnu" },
        { accessToken: first.accessToken, refreshToken: other.refreshToken },
        {
          accessToken: anotherAccount.accessToken,
          refreshToken: first.refreshToken,
        },
        {
          accessToken: wrongOwner.accessToken,
          refreshToken: first.refreshToken,
        },
      ]) {
        await expectUnauthenticated(proofs);
      }
      const accounts = await database.db
        .select()
        .from(sessions)
        .where(
          or(
            eq(sessions.userId, first.userId),
            eq(sessions.userId, anotherAccount.userId),
          ),
        );
      assert.equal(accounts.length, 3);
      assert.ok(accounts.every((session) => session.revokedAt === null));
      await sessionService.revoke({
        accessToken: first.accessToken,
        refreshToken: first.refreshToken,
      });
      await expectExpired(first.refreshToken);
    });

    it("refuse un JWT valide accompagné du refresh consommé sans révoquer la session", async () => {
      const { sessionId, refreshToken } = await openSession("revoke-consumed");
      const { tokens } = await sessionService.refresh(refreshToken);
      assert.ok(await accessTokens.verify(tokens.accessToken));
      await expectUnauthenticated({
        accessToken: tokens.accessToken,
        refreshToken,
      });
      assert.equal((await readSession(sessionId)).session.revokedAt, null);
      await sessionService.refresh(tokens.refreshToken);
    });

    it("accepte le JWT seul après rotation et refuse le refresh consommé", async () => {
      const { accessToken, refreshToken } = await openSession("revoke-rotated");
      const { tokens } = await sessionService.refresh(refreshToken);
      await expectUnauthenticated({ refreshToken });
      await sessionService.revoke({ accessToken });
      await expectExpired(tokens.refreshToken);
    });

    it("refuse les preuves d'une session dont l'échéance absolue est passée", async () => {
      const { sessionId, accessToken, refreshToken } =
        await openSession("revoke-expired");
      await database.db
        .update(sessions)
        .set({
          createdAt: sql`clock_timestamp() - interval '30 days'`,
          expiresAt: sql`clock_timestamp()`,
        })
        .where(eq(sessions.id, sessionId));
      await expectUnauthenticated({ accessToken });
      await expectUnauthenticated({ refreshToken });
      assert.equal((await readSession(sessionId)).session.revokedAt, null);
    });

    async function waitForLockCount(expected: number) {
      const deadline = Date.now() + 5_000;
      for (;;) {
        const {
          rows: [state],
        } = await database.db.execute<{ total: number }>(sql`
          select count(*)::int as total from pg_stat_activity
          where datname = current_database() and wait_event_type = 'Lock'
        `);
        if (state.total === expected) {
          return;
        }
        assert.ok(
          Date.now() < deadline,
          "Les opérations n'attendent pas le verrou de session",
        );
        await setTimeout(10);
      }
    }

    for (const first of ["rotation", "révocation"] as const) {
      it(`sérialise la rotation et la déconnexion avec la ${first} en premier`, async () => {
        const { sessionId, refreshToken } = await openSession(`race-${first}`);
        const rotate = () => sessionService.refresh(refreshToken);
        const revoke = () => sessionService.revoke({ refreshToken });
        const operations: (
          ReturnType<typeof rotate> | ReturnType<typeof revoke>
        )[] = [];
        // Le verrou initial permet de vérifier l'ordre d'attente réel dans PostgreSQL.
        await database.db.transaction(async (transaction) => {
          await transaction
            .select()
            .from(sessions)
            .where(eq(sessions.id, sessionId))
            .for("update");
          operations.push(first === "rotation" ? rotate() : revoke());
          await waitForLockCount(1);
          operations.push(first === "rotation" ? revoke() : rotate());
          await waitForLockCount(2);
        });
        const [success, failure] = await Promise.allSettled(operations);
        assert.equal(success.status, "fulfilled");
        assert.equal(failure.status, "rejected");
        assert.ok(failure.reason instanceof HttpException);
        assert.equal(failure.reason.getStatus(), 401);
        const { session, tokens } = await readSession(sessionId);
        if (first === "révocation") {
          assert.deepEqual(failure.reason.getResponse(), {
            code: "SESSION_EXPIRED",
            message: "Session expired",
          });
          assert.ok(session.revokedAt);
          assert.equal(tokens.length, 1);
          return;
        }
        assert.deepEqual(failure.reason.getResponse(), {
          code: "UNAUTHENTICATED",
          message: "Unauthenticated",
        });
        assert.equal(session.revokedAt, null);
        assert.equal(tokens.length, 2);
        const result = success.value;
        assert.ok(result);
        await sessionService.revoke({
          refreshToken: result.tokens.refreshToken,
        });
        await expectExpired(result.tokens.refreshToken);
      });
    }
  });
});
