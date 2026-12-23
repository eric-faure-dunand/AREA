import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import {
  ForbiddenException,
  INestApplication,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";
import { AuthService } from "../../src/auth/auth.service";
import { SessionService } from "../../src/auth/session/session.service";
import { DatabaseService } from "../../src/database/database.service";

const PATH = "/api/auth/login";
const WEB_ORIGIN = "https://web.example.test";
const INPUT = { identifier: "Alice", password: "  Mot de passe É🔐  " };
const USER = {
  id: "c0a8012e-7f6e-4ebe-88a5-184aea10a9ce",
  email: "alice@example.test",
  username: "Alice",
  identities: [{ provider: "google" }],
};
const TOKENS = {
  accessToken: "access-factice",
  refreshToken: "refresh-factice",
  expiresIn: 900,
};
const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};
const INVALID_CREDENTIALS = {
  code: "INVALID_CREDENTIALS",
  message: "Invalid credentials",
};
const NOT_CONFIRMED = {
  code: "ACCOUNT_NOT_CONFIRMED",
  message: "Account not confirmed",
};
const ORIGIN_DENIED = {
  code: "CSRF_ORIGIN_DENIED",
  message: "Request origin not allowed",
};
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

describe("POST /api/auth/login", () => {
  let app: INestApplication<App>;
  let nodeEnv: string;
  let webOrigin: string;
  const verify = mock.fn<AuthService["verifyLocalCredentials"]>(() =>
    Promise.resolve({ id: USER.id }),
  );
  const issue = mock.fn<SessionService["issue"]>(() => Promise.resolve(TOKENS));
  const selectUser = mock.fn(() =>
    Promise.resolve([
      {
        id: USER.id,
        email: USER.email,
        username: USER.username,
        provider: "google",
      },
    ]),
  );

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthService)
      .useValue({ verifyLocalCredentials: verify })
      .overrideProvider(SessionService)
      .useValue({ issue })
      .overrideProvider(DatabaseService)
      .useValue({
        db: {
          select: () => ({
            from: () => ({
              leftJoin: () => ({ where: () => ({ orderBy: selectUser }) }),
            }),
          }),
        },
      })
      .overrideProvider(ConfigService)
      .useValue({
        get(key: string) {
          if (key === "NODE_ENV") return nodeEnv;
          if (key === "WEB_ORIGIN") return webOrigin;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await app.close();
  });

  beforeEach(() => {
    nodeEnv = "production";
    webOrigin = WEB_ORIGIN;
    verify.mock.resetCalls();
    issue.mock.resetCalls();
    selectUser.mock.resetCalls();
  });

  function login() {
    return request(app.getHttpServer()).post(PATH);
  }

  it("pose deux cookies sécurisés et ne rend que l'utilisateur public au web", async () => {
    await login()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", "area_session=ancienne-session-factice")
      .send(INPUT)
      .expect(200)
      .expect("Cache-Control", "no-store")
      .expect({ user: USER })
      .expect((response) => {
        const cookies: unknown = response.headers["set-cookie"];
        assert.ok(Array.isArray(cookies));
        const values = Array.from<unknown>(cookies).map((value) => {
          assert.ok(typeof value === "string");
          assert.match(value, /; Expires=[^;]+;/);
          return value.replace(/; Expires=[^;]+/, "");
        });
        assert.deepEqual(values, [
          "area_session=access-factice; Max-Age=900; Path=/api; HttpOnly; Secure; SameSite=Lax",
          "area_refresh=refresh-factice; Max-Age=2592000; Path=/api/auth; HttpOnly; Secure; SameSite=Lax",
        ]);
      });
    assert.equal(verify.mock.calls[0].arguments[0].password, INPUT.password);
    assert.deepEqual(issue.mock.calls[0].arguments, [USER.id]);
  });

  it("accepte l'origine HTTP explicite et omet Secure hors production", async () => {
    nodeEnv = "test";
    webOrigin = "http://localhost:5173";
    await login()
      .set("Origin", webOrigin)
      .send(INPUT)
      .expect(200)
      .expect((response) => {
        const cookies: unknown = response.headers["set-cookie"];
        assert.ok(Array.isArray(cookies));
        for (const cookie of Array.from<unknown>(cookies)) {
          assert.ok(typeof cookie === "string");
          assert.doesNotMatch(cookie, /; Secure(?:;|$)/);
        }
      });
  });

  it("renvoie les jetons au mobile sans cookie, même sans Origin", async () => {
    await login()
      .set("X-Area-Client", "mobile")
      .send(INPUT)
      .expect(200)
      .expect("Cache-Control", "no-store")
      .expect({ user: USER, tokens: TOKENS })
      .expect((response) => {
        assert.equal(response.headers["set-cookie"], undefined);
      });
  });

  it("refuse les origines étrangères, nulles, ambiguës ou absentes côté web", async () => {
    for (const origin of [
      "https://other.example.test",
      "null",
      `${WEB_ORIGIN}.evil.test`,
      `${WEB_ORIGIN}/`,
      `${WEB_ORIGIN}, https://other.example.test`,
    ]) {
      await login()
        .set("Origin", origin)
        .send(INPUT)
        .expect(403)
        .expect(ORIGIN_DENIED);
    }
    await login().send(INPUT).expect(403).expect(ORIGIN_DENIED);
    assert.equal(verify.mock.callCount(), 0);
    assert.equal(issue.mock.callCount(), 0);
  });

  it("refuse un en-tête mobile forgé sur une requête navigateur non autorisée", async () => {
    await login()
      .set("X-Area-Client", "mobile")
      .set("Origin", "https://other.example.test")
      .send(INPUT)
      .expect(403)
      .expect(ORIGIN_DENIED);
    await login()
      .set("X-Area-Client", "mobile")
      .set("Sec-Fetch-Site", "cross-site")
      .send(INPUT)
      .expect(403)
      .expect(ORIGIN_DENIED);
    await login()
      .set("X-Area-Client", "mobile")
      .set("Referer", "https://other.example.test/")
      .send(INPUT)
      .expect(403)
      .expect(ORIGIN_DENIED);
    assert.equal(verify.mock.callCount(), 0);
    assert.equal(issue.mock.callCount(), 0);
  });

  it("refuse le mode mobile avec un cookie de session, un Bearer ou un mode inconnu", async () => {
    for (const cookie of ["area_session", "area_refresh"]) {
      await login()
        .set("X-Area-Client", "mobile")
        .set("Origin", WEB_ORIGIN)
        .set("Cookie", `unrelated=1; ${cookie}=factice`)
        .send(INPUT)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    await login()
      .set("X-Area-Client", "mobile")
      .set("Authorization", "Bearer bearer-factice")
      .send(INPUT)
      .expect(400)
      .expect(VALIDATION_ERROR);
    await login()
      .set("X-Area-Client", "unknown")
      .set("Origin", WEB_ORIGIN)
      .send(INPUT)
      .expect(400)
      .expect(VALIDATION_ERROR);
    assert.equal(verify.mock.callCount(), 0);
  });

  it("refuse le corps invalide et expurge les erreurs du parseur JSON", async () => {
    await login()
      .set("Origin", WEB_ORIGIN)
      .send({ ...INPUT, password: 123 })
      .expect(400)
      .expect(VALIDATION_ERROR);
    await login()
      .set("Origin", WEB_ORIGIN)
      .type("application/json")
      .send('{"password":"mot-de-passe-factice",}')
      .expect(400)
      .expect(VALIDATION_ERROR);
    assert.equal(verify.mock.callCount(), 0);
    assert.equal(issue.mock.callCount(), 0);
  });

  it("préserve les erreurs génériques de connexion sans émettre de session", async () => {
    verify.mock.mockImplementationOnce(() =>
      Promise.reject(new UnauthorizedException(INVALID_CREDENTIALS)),
    );
    await login()
      .set("Origin", WEB_ORIGIN)
      .send(INPUT)
      .expect(401)
      .expect(INVALID_CREDENTIALS);
    verify.mock.mockImplementationOnce(() =>
      Promise.reject(new ForbiddenException(NOT_CONFIRMED)),
    );
    await login()
      .set("Origin", WEB_ORIGIN)
      .send(INPUT)
      .expect(403)
      .expect(NOT_CONFIRMED);
    assert.equal(issue.mock.callCount(), 0);
  });

  it("masque les erreurs de projection, de configuration et d'émission", async () => {
    selectUser.mock.mockImplementationOnce(() =>
      Promise.reject(new Error("email-factice-sensible")),
    );
    await login()
      .set("Origin", WEB_ORIGIN)
      .send(INPUT)
      .expect(500)
      .expect(INTERNAL_ERROR);
    assert.equal(issue.mock.callCount(), 0);
    issue.mock.mockImplementationOnce(() =>
      Promise.reject(new InternalServerErrorException(INTERNAL_ERROR)),
    );
    await login()
      .set("Origin", WEB_ORIGIN)
      .send(INPUT)
      .expect(500)
      .expect(INTERNAL_ERROR)
      .expect((response) => {
        assert.equal(response.headers["set-cookie"], undefined);
      });
    webOrigin = "http://web.example.test";
    await login()
      .set("Origin", webOrigin)
      .send(INPUT)
      .expect(500)
      .expect(INTERNAL_ERROR);
    assert.equal(issue.mock.callCount(), 1);
  });
});
