// Vérifie le fournisseur dans NestJS avec l'instance temporaire de testPostgres.sh.
import "reflect-metadata";
import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { INestApplication, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { sql } from "drizzle-orm";
import request from "supertest";
import type { App } from "supertest/types";
import { AppModule } from "../../src/app.module";
import { DatabaseModule } from "../../src/database/database.module";
import { DatabaseService } from "../../src/database/database.service";

const FEATURE_DATABASE = Symbol("FEATURE_DATABASE");

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: FEATURE_DATABASE,
      inject: [DatabaseService],
      useFactory: (database: DatabaseService) => database.db,
    },
  ],
})
class TestFeatureModule {}

function getTestSocket(): string {
  const socket = process.env.AREA_TEST_POSTGRES_SOCKET;
  assert.ok(socket, "Lancer cette suite avec test/db/testPostgres.sh");
  return socket;
}

async function createApp(socket: string): Promise<INestApplication<App>> {
  const url = new URL("postgresql://area_test@localhost:5432/postgres");
  url.searchParams.set("host", socket);
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule, TestFeatureModule],
  })
    .overrideProvider(ConfigService)
    .useValue(new ConfigService({ DATABASE_URL: url.href }))
    .compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

describe("DatabaseModule sur PostgreSQL", () => {
  it("partage le client Drizzle, exécute une requête et ferme le pool à l'arrêt", async () => {
    const app = await createApp(getTestSocket());
    const database = app.get(DatabaseService);
    try {
      assert.equal(app.get(FEATURE_DATABASE), database.db);
      const result = await database.db.execute(sql`
        SELECT 1 AS value, current_setting('server_version_num') AS version
      `);
      assert.equal(result.rows[0].value, 1);
      assert.equal(Math.floor(Number(result.rows[0].version) / 10000), 16);
    } finally {
      await app.close();
    }
    await assert.rejects(
      database.db.execute(sql`SELECT 1`),
      (error: unknown) => {
        assert.ok(error instanceof Error && error.cause instanceof Error);
        assert.match(
          error.cause.message,
          /Cannot use a pool after calling end/,
        );
        return true;
      },
    );
  });

  it("laisse /health répondre quand PostgreSQL est indisponible", async () => {
    const app = await createApp(join(getTestSocket(), "socket-inexistant"));
    try {
      await assert.rejects(
        app.get(DatabaseService).db.execute(sql`SELECT 1`),
        (error: unknown) => {
          assert.ok(error instanceof Error && error.cause instanceof Error);
          assert.match(error.cause.message, /ENOENT/);
          return true;
        },
      );
      await request(app.getHttpServer())
        .get("/health")
        .expect(200)
        .expect({ status: "ok" });
    } finally {
      await app.close();
    }
  });
});
