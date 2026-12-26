import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import { INestApplication, InternalServerErrorException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";
import { CurrentUserService } from "../../src/auth/currentUser.service";
import { SessionAuthenticationService } from "../../src/auth/session/sessionAuthentication.service";

const USER = {
  id: "c0a8012e-7f6e-4ebe-88a5-184aea10a9ce",
  email: "alice@example.test",
  username: "Alice",
  identities: [{ provider: "google" }],
};
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

describe("GET /api/me", () => {
  let app: INestApplication<App>;
  const load = mock.fn<CurrentUserService["load"]>(() => Promise.resolve(USER));

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CurrentUserService)
      .useValue({ load })
      .overrideProvider(SessionAuthenticationService)
      .useValue({
        authenticate: () =>
          Promise.resolve({
            userId: USER.id,
            sessionId: "68a6e931-f0e5-4e31-b165-d03b1f332ffa",
          }),
      })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await app.close();
  });

  beforeEach(() => {
    load.mock.resetCalls();
  });

  it("retourne directement le profil de la session sans tenir compte d'un identifiant fourni", async () => {
    await request(app.getHttpServer())
      .get("/api/me")
      .query({ userId: "autre-compte" })
      .expect(200)
      .expect("Cache-Control", "no-store")
      .expect(USER);
    assert.deepEqual(load.mock.calls[0].arguments, [USER.id]);
  });

  it("conserve l'erreur générique du service de profil", async () => {
    load.mock.mockImplementationOnce(() =>
      Promise.reject(new InternalServerErrorException(INTERNAL_ERROR)),
    );
    await request(app.getHttpServer())
      .get("/api/me")
      .expect(500)
      .expect(INTERNAL_ERROR);
  });
});
