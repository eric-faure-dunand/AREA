// Tests fonctionnels : application NestJS complète, requêtes HTTP via supertest.
import "reflect-metadata";
import { after, before, describe, it } from "node:test";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";

describe("/health", () => {
  let app: INestApplication<App>;

  before(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    await app.close();
  });

  it("GET /health répond 200 avec le statut ok", async () => {
    await request(app.getHttpServer())
      .get("/health")
      .expect(200)
      .expect("Content-Type", /application\/json/)
      .expect({ status: "ok" });
  });

  it("POST /health est refusé (404)", async () => {
    await request(app.getHttpServer()).post("/health").expect(404);
  });

  it("une route inconnue répond 404", async () => {
    await request(app.getHttpServer()).get("/unknown").expect(404);
  });
});
