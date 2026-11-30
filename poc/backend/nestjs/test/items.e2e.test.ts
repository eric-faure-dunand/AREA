// Tests fonctionnels : application NestJS complète, requêtes HTTP via supertest.
import "reflect-metadata";
import { afterEach, beforeEach, describe, it } from "node:test";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { setupApp } from "../src/setup";

describe("/items", () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = setupApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it("GET /items renvoie une liste vide au départ", async () => {
    await request(app.getHttpServer()).get("/items").expect(200).expect([]);
  });

  it("POST /items crée un élément puis GET le renvoie", async () => {
    await request(app.getHttpServer())
      .post("/items")
      .send({ name: "test" })
      .expect(201)
      .expect({ id: 1, name: "test" });
    await request(app.getHttpServer()).get("/items").expect(200).expect([{ id: 1, name: "test" }]);
  });

  it("POST /items refuse un nom vide", async () => {
    await request(app.getHttpServer()).post("/items").send({ name: "" }).expect(400);
  });

  it("POST /items refuse un corps sans nom", async () => {
    await request(app.getHttpServer()).post("/items").send({}).expect(400);
  });
});
