import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import { INestApplication, InternalServerErrorException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";
import { SessionService } from "../../src/auth/session/session.service";

const WEB_ORIGIN = "https://web.example.test";
const INPUT = { refreshToken: "refresh-factice" };
const COOKIE = `area_refresh=${INPUT.refreshToken}`;
const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};
const ORIGIN_DENIED = {
  code: "CSRF_ORIGIN_DENIED",
  message: "Request origin not allowed",
};
const RESULT = {
  user: {
    id: "c0a8012e-7f6e-4ebe-88a5-184aea10a9ce",
    email: "alice@example.test",
    username: "Alice",
    identities: [],
  },
  tokens: {
    accessToken: "nouvel-access-factice",
    refreshToken: "nouveau-refresh-factice",
    expiresIn: 900,
  },
};

describe("POST /api/auth/token", () => {
  let app: INestApplication<App>;
  const refresh = mock.fn<SessionService["refresh"]>(() =>
    Promise.resolve({ ...RESULT, expiresAt: new Date(Date.now() + 60_000) }),
  );

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SessionService)
      .useValue({ refresh })
      .overrideProvider(ConfigService)
      .useValue(new ConfigService({ NODE_ENV: "production", WEB_ORIGIN }))
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await app.close();
  });

  beforeEach(() => {
    refresh.mock.resetCalls();
  });

  function token() {
    return request(app.getHttpServer())
      .post("/api/auth/token")
      .expect("Cache-Control", "no-store");
  }

  it("renouvelle les cookies web sans exposer de jetons dans le corps", async () => {
    const response = await token()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", `area_session=expire; ${COOKIE}; autre=1`)
      .expect(200)
      .expect({ user: RESULT.user });
    assert.deepEqual(refresh.mock.calls[0].arguments, [INPUT.refreshToken]);
    const cookies = response.get("Set-Cookie");
    assert.ok(cookies);
    assert.equal(cookies.length, 2);
    const [access, refreshCookie] = cookies;
    assert.match(
      access,
      /^area_session=nouvel-access-factice; Max-Age=\d+; Path=\/api; Expires=[^;]+; HttpOnly; Secure; SameSite=Lax$/,
    );
    assert.match(
      refreshCookie,
      /^area_refresh=nouveau-refresh-factice; Max-Age=\d+; Path=\/api\/auth; Expires=[^;]+; HttpOnly; Secure; SameSite=Lax$/,
    );
    for (const cookie of cookies) {
      const maxAge = Number(/Max-Age=(\d+)/.exec(cookie)?.[1]);
      assert.ok(maxAge > 0 && maxAge <= 60);
    }
  });

  it("renvoie le profil et les jetons au mobile sans cookie", async () => {
    const response = await token()
      .set("X-Area-Client", "mobile")
      .send(INPUT)
      .expect(200)
      .expect(RESULT);
    assert.equal(response.get("Set-Cookie"), undefined);
    assert.deepEqual(refresh.mock.calls[0].arguments, [INPUT.refreshToken]);
  });

  it("refuse les corps mobiles invalides et masque le JSON mal formé", async () => {
    for (const input of [
      {},
      [],
      { refreshToken: null },
      { refreshToken: 1 },
      { refreshToken: "" },
      { refreshToken: "  " },
      { ...INPUT, extra: true },
    ]) {
      await token()
        .set("X-Area-Client", "mobile")
        .send(input)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    await token()
      .set("X-Area-Client", "mobile")
      .expect(400)
      .expect(VALIDATION_ERROR);
    await token()
      .set("X-Area-Client", "mobile")
      .type("application/json")
      .send('{"refreshToken":"secret-factice",}')
      .expect(400)
      .expect(VALIDATION_ERROR);
    assert.equal(refresh.mock.callCount(), 0);
  });

  it("refuse les transports mixtes, les corps web et les cookies ambigus", async () => {
    for (const cookie of [COOKIE, "area_session=ancien", "autre=1"]) {
      await token()
        .set("X-Area-Client", "mobile")
        .set("Cookie", cookie)
        .send(INPUT)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    for (const body of [INPUT, {}, "texte"]) {
      await token()
        .set("Origin", WEB_ORIGIN)
        .set("Cookie", COOKIE)
        .send(body)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    await token()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", `${COOKIE}; ${COOKIE}`)
      .expect(400)
      .expect(VALIDATION_ERROR);
    await token()
      .set("Origin", WEB_ORIGIN)
      .set("X-Area-Client", "unknown")
      .set("Cookie", COOKIE)
      .expect(400)
      .expect(VALIDATION_ERROR);
    await token()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", COOKIE)
      .set("Authorization", "Bearer factice")
      .expect(400)
      .expect(VALIDATION_ERROR);
    await token()
      .set("X-Area-Client", "mobile")
      .set("Authorization", "Bearer factice")
      .send(INPUT)
      .expect(400)
      .expect(VALIDATION_ERROR);
    assert.equal(refresh.mock.callCount(), 0);
  });

  it("contrôle l'origine avant la rotation même avec un en-tête mobile forgé", async () => {
    await token().set("Cookie", COOKIE).expect(403).expect(ORIGIN_DENIED);
    await token()
      .set("Cookie", COOKIE)
      .set("Origin", "https://other.example.test")
      .expect(403)
      .expect(ORIGIN_DENIED);
    await token()
      .set("X-Area-Client", "mobile")
      .set("Origin", "https://other.example.test")
      .send(INPUT)
      .expect(403)
      .expect(ORIGIN_DENIED);
    await token()
      .set("X-Area-Client", "mobile")
      .set("Sec-Fetch-Site", "cross-site")
      .send(INPUT)
      .expect(403)
      .expect(ORIGIN_DENIED);
    assert.equal(refresh.mock.callCount(), 0);
  });

  it("refuse le cookie absent et conserve les erreurs génériques sans poser de cookie", async () => {
    await token()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", "area_session=ancien")
      .expect(401)
      .expect({ code: "SESSION_EXPIRED", message: "Session expired" });
    assert.equal(refresh.mock.callCount(), 0);
    const error = { code: "INTERNAL_ERROR", message: "Internal error" };
    refresh.mock.mockImplementationOnce(() =>
      Promise.reject(new InternalServerErrorException(error)),
    );
    const response = await token()
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", COOKIE)
      .expect(500)
      .expect(error);
    assert.equal(response.get("Set-Cookie"), undefined);
  });
});
