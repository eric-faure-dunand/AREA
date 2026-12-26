import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import {
  INestApplication,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";
import { SessionService } from "../../src/auth/session/session.service";

const WEB_ORIGIN = "https://web.example.test";
const ACCESS = "access-factice";
const REFRESH = "refresh-factice";
const COOKIE = `area_session=${ACCESS}; area_refresh=${REFRESH}`;
const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};
const ORIGIN_DENIED = {
  code: "CSRF_ORIGIN_DENIED",
  message: "Request origin not allowed",
};

describe("POST /api/auth/logout", () => {
  let app: INestApplication<App>;
  let nodeEnv: string;
  const revoke = mock.fn<SessionService["revoke"]>(() => Promise.resolve());

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SessionService)
      .useValue({ revoke })
      .overrideProvider(ConfigService)
      .useValue({
        get(key: string) {
          if (key === "NODE_ENV") return nodeEnv;
          if (key === "WEB_ORIGIN") return WEB_ORIGIN;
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
    revoke.mock.resetCalls();
  });

  function logout() {
    return request(app.getHttpServer())
      .post("/api/auth/logout")
      .expect("Cache-Control", "no-store");
  }

  it("transmet les deux preuves web et efface les cookies sur leurs chemins d'origine", async () => {
    const response = await logout()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", `autre=1; ${COOKIE}`)
      .expect(204);
    assert.equal(response.text, "");
    assert.deepEqual(revoke.mock.calls[0].arguments, [
      { accessToken: ACCESS, refreshToken: REFRESH },
    ]);
    const cookies = response.get("Set-Cookie");
    assert.ok(cookies);
    assert.deepEqual(
      cookies.map((cookie) => cookie.replace(/; Expires=[^;]+/, "")),
      [
        "area_session=; Max-Age=0; Path=/api; HttpOnly; Secure; SameSite=Lax",
        "area_refresh=; Max-Age=0; Path=/api/auth; HttpOnly; Secure; SameSite=Lax",
      ],
    );
  });

  it("efface les deux cookies sans Secure hors production même avec un seul cookie reçu", async () => {
    nodeEnv = "test";
    const response = await logout()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", `area_refresh=${REFRESH}`)
      .expect(204);
    const cookies = response.get("Set-Cookie");
    assert.ok(cookies);
    assert.equal(cookies.length, 2);
    for (const cookie of cookies) {
      assert.doesNotMatch(cookie, /; Secure(?:;|$)/);
      assert.match(cookie, /; Max-Age=0;/);
    }
  });

  it("refuse les transports mixtes, les cookies ambigus et les entrées invalides", async () => {
    for (const cookie of [COOKIE, "autre=1"]) {
      await logout()
        .set("X-Area-Client", "mobile")
        .set("Cookie", cookie)
        .set("Authorization", `Bearer ${ACCESS}`)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    for (const cookie of [
      `${COOKIE}; area_session=autre`,
      `${COOKIE}; area_refresh=autre`,
    ]) {
      await logout()
        .set("Origin", WEB_ORIGIN)
        .set("Cookie", cookie)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    await logout()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", COOKIE)
      .set("Authorization", `Bearer ${ACCESS}`)
      .expect(400)
      .expect(VALIDATION_ERROR);
    await logout()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", COOKIE)
      .send({ refreshToken: REFRESH })
      .expect(400)
      .expect(VALIDATION_ERROR);
    await logout()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", COOKIE)
      .send({})
      .expect(400)
      .expect(VALIDATION_ERROR);
    for (const input of [
      {},
      { refreshToken: null },
      { refreshToken: " " },
      { refreshToken: 1 },
      { extra: REFRESH },
    ]) {
      await logout()
        .set("X-Area-Client", "mobile")
        .set("Authorization", `Bearer ${ACCESS}`)
        .send(input)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    for (const authorization of ["Basic factice", "Bearer", "Bearer a b"]) {
      await logout()
        .set("X-Area-Client", "mobile")
        .set("Authorization", authorization)
        .send({ refreshToken: REFRESH })
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    await logout()
      .set("X-Area-Client", "mobile")
      .type("application/json")
      .send('{"refreshToken":"secret-factice",}')
      .expect(400)
      .expect(VALIDATION_ERROR);
    assert.equal(revoke.mock.callCount(), 0);
  });

  it("refuse une origine interdite avant toute révocation, même avec un mode mobile forgé", async () => {
    await logout().set("Cookie", COOKIE).expect(403).expect(ORIGIN_DENIED);
    await logout()
      .set("Origin", "https://other.example.test")
      .set("Cookie", COOKIE)
      .expect(403)
      .expect(ORIGIN_DENIED);
    await logout()
      .set("X-Area-Client", "mobile")
      .set("Origin", "https://other.example.test")
      .send({ refreshToken: REFRESH })
      .expect(403)
      .expect(ORIGIN_DENIED);
    await logout()
      .set("X-Area-Client", "mobile")
      .set("Sec-Fetch-Site", "cross-site")
      .set("Authorization", `Bearer ${ACCESS}`)
      .expect(403)
      .expect(ORIGIN_DENIED);
    assert.equal(revoke.mock.callCount(), 0);
  });

  it("conserve les cookies en cas de refus ou d'erreur technique", async () => {
    const denied = { code: "UNAUTHENTICATED", message: "Unauthenticated" };
    const failure = { code: "INTERNAL_ERROR", message: "Internal error" };
    for (const error of [
      new UnauthorizedException(denied),
      new InternalServerErrorException(failure),
    ]) {
      revoke.mock.mockImplementationOnce(() => Promise.reject(error));
      const response = await logout()
        .set("Origin", WEB_ORIGIN)
        .set("Cookie", COOKIE)
        .expect(error.getStatus());
      assert.deepEqual(response.body, error.getResponse());
      assert.equal(response.get("Set-Cookie"), undefined);
    }
  });
});
