// Tests unitaires de la configuration, sans requête PostgreSQL.
import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConfigService } from "@nestjs/config";
import { DatabaseService } from "../../src/database/database.service";

describe("DatabaseService", () => {
  it("initialise un client Drizzle à partir d'une URL PostgreSQL valide", async () => {
    const config = new ConfigService({
      DATABASE_URL: "postgresql://area_test@localhost:5432/area_test",
    });
    const service = new DatabaseService(config);
    try {
      assert.equal(typeof service.db.execute, "function");
      assert.equal(typeof service.db.query.users.findFirst, "function");
    } finally {
      await service.onApplicationShutdown();
    }
  });

  it("démarre sans pool si l'URL est absente ou vide", async () => {
    for (const databaseUrl of [undefined, "  "]) {
      const config = new ConfigService({ DATABASE_URL: databaseUrl ?? "" });
      if (databaseUrl === undefined) {
        config.get = () => undefined;
      }
      const service = new DatabaseService(config);
      assert.throws(() => service.db, {
        message: "PostgreSQL is not configured",
      });
      await service.onApplicationShutdown();
    }
  });

  it("refuse les URL invalides sans inclure leur valeur dans l'erreur", () => {
    for (const databaseUrl of [
      "postgresql://area_test:secret-factice@invalid host/area_test",
      "postgresql://area_test:secret-factice@localhost",
      "https://area_test:secret-factice@localhost/area_test",
      "postgresql://area_test:%ZZ@localhost/area_test",
    ]) {
      const config = new ConfigService({ DATABASE_URL: databaseUrl });
      assert.throws(() => new DatabaseService(config), {
        message: "DATABASE_URL must be a valid PostgreSQL URL",
      });
    }
  });
});
