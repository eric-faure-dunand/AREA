import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import { Controller, Get, INestApplication, Post } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../../src/app.module";
import { CurrentSession } from "../../../src/auth/session/currentSession.decorator";
import {
  SessionAccessTokenService,
  SessionIdentity,
} from "../../../src/auth/session/sessionAccessToken.service";
import { DatabaseService } from "../../../src/database/database.service";

const WEB_ORIGIN = "https://web.example.test";
const IDENTITY = {
  userId: "c0a8012e-7f6e-4ebe-88a5-184aea10a9ce",
  sessionId: "68a6e931-f0e5-4e31-b165-d03b1f332ffa",
};
const UNAUTHENTICATED = { code: "UNAUTHENTICATED", message: "Unauthenticated" };
const ORIGIN_DENIED = {
  code: "CSRF_ORIGIN_DENIED",
  message: "Request origin not allowed",
};
const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};

@Controller("api/private-test")
class PrivateController {
  @Get()
  read(@CurrentSession() session: SessionIdentity): SessionIdentity {
    return session;
  }

  @Post()
  write(@CurrentSession() session: SessionIdentity): SessionIdentity {
    return session;
  }
}

describe("SessionGuard", () => {
  let app: INestApplication<App>;
  let cookie: string;
  let bearer: string;
  const findSession = mock.fn(() =>
    Promise.resolve([{ id: IDENTITY.sessionId }]),
  );

  before(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [PrivateController],
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          NODE_ENV: "production",
          WEB_ORIGIN,
          SESSION_SIGNING_KEY: Buffer.alloc(32, 0x11).toString("base64url"),
        }),
      )
      .overrideProvider(DatabaseService)
      .useValue({
        db: { select: () => ({ from: () => ({ where: findSession }) }) },
      })
      .compile();
    const { accessToken } = await moduleRef
      .get(SessionAccessTokenService)
      .sign(IDENTITY, new Date(Date.now() + 60_000));
    cookie = `area_session=${accessToken}`;
    bearer = `Bearer ${accessToken}`;
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await app.close();
  });

  beforeEach(() => {
    findSession.mock.resetCalls();
  });

  function privateRoute() {
    return request(app.getHttpServer());
  }

  it("protège par défaut les routes sans annotation et refuse un refresh seul", async () => {
    await privateRoute()
      .get("/api/private-test")
      .expect(401)
      .expect(UNAUTHENTICATED);
    await privateRoute()
      .post("/api/private-test")
      .expect(401)
      .expect(UNAUTHENTICATED);
    await privateRoute()
      .get("/api/private-test")
      .set("Cookie", "area_refresh=factice")
      .expect(401)
      .expect(UNAUTHENTICATED);
    await privateRoute()
      .get("/api/private-test")
      .set("Authorization", "Bearer invalide")
      .expect(401)
      .expect(UNAUTHENTICATED);
    assert.equal(findSession.mock.callCount(), 0);
  });

  it("transmet l'identité vérifiée au contrôleur pour un GET sans Origin", async () => {
    await privateRoute()
      .get("/api/private-test")
      .set("Cookie", cookie)
      .expect(200)
      .expect(IDENTITY);
    await privateRoute()
      .get("/api/private-test")
      .set("Authorization", bearer)
      .expect(200)
      .expect(IDENTITY);
    assert.equal(findSession.mock.callCount(), 2);
  });

  it("relit la session à chaque accès et refuse un JWT dont la session a disparu", async () => {
    await privateRoute()
      .get("/api/private-test")
      .set("Cookie", cookie)
      .expect(200)
      .expect(IDENTITY);
    findSession.mock.mockImplementationOnce(() => Promise.resolve([]));
    await privateRoute()
      .get("/api/private-test")
      .set("Cookie", cookie)
      .expect(401)
      .expect(UNAUTHENTICATED);
    assert.equal(findSession.mock.callCount(), 2);
  });

  it("autorise une mutation web de même origine et un Bearer mobile sans Origin", async () => {
    await privateRoute()
      .post("/api/private-test")
      .set("Cookie", cookie)
      .set("Origin", WEB_ORIGIN)
      .expect(201)
      .expect(IDENTITY);
    await privateRoute()
      .post("/api/private-test")
      .set("Authorization", bearer)
      .expect(201)
      .expect(IDENTITY);
  });

  it("refuse les mutations avec cookie sans origine autorisée, même en mode mobile forgé", async () => {
    for (const origin of [undefined, "null", "https://other.example.test"]) {
      const call = privateRoute()
        .post("/api/private-test")
        .set("Cookie", cookie);
      if (origin) call.set("Origin", origin);
      await call.expect(403).expect(ORIGIN_DENIED);
    }
    await privateRoute()
      .post("/api/private-test")
      .set("Cookie", cookie)
      .set("X-Area-Client", "mobile")
      .expect(403)
      .expect(ORIGIN_DENIED);
    await privateRoute()
      .post("/api/private-test")
      .set("Cookie", cookie)
      .set("Authorization", bearer)
      .set("X-Area-Client", "mobile")
      .set("Origin", "https://other.example.test")
      .expect(403)
      .expect(ORIGIN_DENIED);
    await privateRoute()
      .post("/api/private-test")
      .set("Authorization", bearer)
      .set("Sec-Fetch-Site", "cross-site")
      .expect(403)
      .expect(ORIGIN_DENIED);
    assert.equal(findSession.mock.callCount(), 0);
  });

  it("refuse les transports mixtes même avec une origine autorisée", async () => {
    await privateRoute()
      .post("/api/private-test")
      .set("Cookie", cookie)
      .set("Authorization", bearer)
      .set("Origin", WEB_ORIGIN)
      .expect(400)
      .expect(VALIDATION_ERROR);
    await privateRoute()
      .get("/api/private-test")
      .set("Cookie", cookie)
      .set("X-Area-Client", "mobile")
      .expect(400)
      .expect(VALIDATION_ERROR);
    assert.equal(findSession.mock.callCount(), 0);
  });

  it("laisse les routes publiques et la révocation appliquer leurs règles propres", async () => {
    await privateRoute().get("/health").expect(200).expect({ status: "ok" });
    for (const path of ["register", "login", "confirm", "confirm/resend"]) {
      await privateRoute()
        .post(`/api/auth/${path}`)
        .send({})
        .expect(400)
        .expect(VALIDATION_ERROR);
    }
    await privateRoute()
      .post("/api/auth/token")
      .set("Origin", WEB_ORIGIN)
      .expect(401)
      .expect({ code: "SESSION_EXPIRED", message: "Session expired" });
    await privateRoute()
      .post("/api/auth/logout")
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", "area_session=jwt-invalide")
      .expect(401)
      .expect(UNAUTHENTICATED);
    assert.equal(findSession.mock.callCount(), 0);
  });
});
