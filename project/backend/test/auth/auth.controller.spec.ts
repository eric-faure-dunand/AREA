// Vérifie la route de production sans dépendre de PostgreSQL.
import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it, mock } from "node:test";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { DrizzleQueryError } from "drizzle-orm";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";
import { PasswordService } from "../../src/auth/password/password.service";
import { DatabaseService } from "../../src/database/database.service";

const REGISTER_PATH = "/api/auth/register";
const INPUT = {
  email: "alice@example.test",
  username: "AliceDev",
  password: "Mot de passe fictif",
  locale: "fr",
};
const HASH = "hash-factice";
const VALIDATION_ERROR = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};
const INTERNAL_ERROR = { code: "INTERNAL_ERROR", message: "Internal error" };

describe("POST /api/auth/register", () => {
  let app: INestApplication<App>;
  const hash = mock.fn<PasswordService["hash"]>(() => Promise.resolve(HASH));
  const insert = mock.fn(() => {
    throw new DrizzleQueryError(
      "INSERT INTO users ...",
      [HASH],
      new Error("postgresql://test:secret-factice@localhost/db"),
    );
  });

  before(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordService)
      .useValue({ hash })
      .overrideProvider(DatabaseService)
      .useValue({ db: { insert } })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  after(async () => {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- app reste indéfini si before échoue avant de le créer.
    await app?.close();
  });

  beforeEach(() => {
    hash.mock.resetCalls();
    insert.mock.resetCalls();
  });

  it("rejette les objets invalides sans atteindre le hachage ou la base", async () => {
    const { username, password, locale } = INPUT;
    const invalidInputs = [
      { username, password, locale },
      { ...INPUT, email: "email-invalide" },
      { ...INPUT, username: "ab" },
      { ...INPUT, username: "a".repeat(33) },
      { ...INPUT, password: "court 🔐" },
      { ...INPUT, locale: "es" },
      { ...INPUT, email: 123 },
      { ...INPUT, username: true },
      { ...INPUT, password: { value: INPUT.password } },
      { ...INPUT, locale: ["fr"] },
      ...Object.keys(INPUT).map((field) => ({ ...INPUT, [field]: null })),
      { ...INPUT, confirmed: true },
      { ...INPUT, passwordHash: HASH },
      {},
      [],
      [INPUT],
    ];

    for (const input of invalidInputs) {
      await request(app.getHttpServer())
        .post(REGISTER_PATH)
        .send(input)
        .expect(400)
        .expect(VALIDATION_ERROR);
    }

    await request(app.getHttpServer())
      .post(REGISTER_PATH)
      .expect(400)
      .expect(VALIDATION_ERROR);
    assert.equal(hash.mock.callCount(), 0);
    assert.equal(insert.mock.callCount(), 0);
  });

  it("rejette les primitives, null et le JSON mal formé au niveau du parseur", async () => {
    const marker = "valeur-sensible-factice";
    for (const body of [
      `{"password":"${marker}",}`,
      `{"password":"${marker}`,
      JSON.stringify(marker),
      "123",
      "true",
      "null",
    ]) {
      const response = await request(app.getHttpServer())
        .post(REGISTER_PATH)
        .type("application/json")
        .send(body)
        .expect(400)
        .expect(VALIDATION_ERROR);
      assert.equal(response.text.includes(marker), false);
      assert.equal(response.text.includes(body), false);
    }
    assert.equal(hash.mock.callCount(), 0);
    assert.equal(insert.mock.callCount(), 0);
  });

  it("conserve le statut 413 pour un corps trop volumineux", async () => {
    await request(app.getHttpServer())
      .post(REGISTER_PATH)
      .send({ ...INPUT, password: "x".repeat(120 * 1024) })
      .expect(413);
    assert.equal(hash.mock.callCount(), 0);
    assert.equal(insert.mock.callCount(), 0);
  });

  it("conserve le comportement de la route santé et des routes inconnues", async () => {
    const server = request(app.getHttpServer());
    await server.get("/health").expect(200).expect({ status: "ok" });
    await server
      .get("/health")
      .type("application/json")
      .send('{"factice":')
      .expect(400)
      .expect((response) => {
        const body = response.body as { code?: unknown };
        assert.equal(body.code, undefined);
      });
    await server.post("/api/auth/inconnue").send(INPUT).expect(404);
  });

  it("masque un échec du hachage et ne tente aucune insertion", async () => {
    hash.mock.mockImplementationOnce(() =>
      Promise.reject(new Error(INPUT.password)),
    );

    await request(app.getHttpServer())
      .post(REGISTER_PATH)
      .send(INPUT)
      .expect(500)
      .expect(INTERNAL_ERROR);
    assert.equal(insert.mock.callCount(), 0);
  });

  it("masque les détails d'un échec de persistance", async () => {
    await request(app.getHttpServer())
      .post(REGISTER_PATH)
      .send(INPUT)
      .expect(500)
      .expect(INTERNAL_ERROR);
    assert.equal(insert.mock.callCount(), 1);
  });
});
