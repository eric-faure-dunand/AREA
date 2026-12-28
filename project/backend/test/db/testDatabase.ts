// Accès au PostgreSQL temporaire démarré par test/db/testPostgres.sh.
import assert from "node:assert/strict";
import { Pool } from "pg";

/** Répertoire du socket Unix de l'instance de test. */
export function testSocket(): string {
  const socket = process.env.AREA_TEST_POSTGRES_SOCKET;
  assert.ok(socket, "Lancer cette suite avec test/db/testPostgres.sh");
  return socket;
}

/** URL de la base `postgres` de l'instance, joignable par son socket. */
export function testServerUrl(socket = testSocket()): URL {
  const url = new URL("postgresql://area_test@localhost:5432/postgres");
  url.searchParams.set("host", socket);
  return url;
}

/**
 * Crée une base vide et renvoie son URL. `setup` est lancé juste après la
 * création, avant toute connexion à la nouvelle base (par exemple ALTER DATABASE).
 */
export async function createTestDatabase(
  name: string,
  setup: readonly string[] = [],
): Promise<string> {
  const url = testServerUrl();
  const adminPool = new Pool({ connectionString: url.href });
  try {
    await adminPool.query(`CREATE DATABASE ${name}`);
    for (const statement of setup) {
      await adminPool.query(statement);
    }
  } finally {
    await adminPool.end();
  }
  url.pathname = `/${name}`;
  return url.href;
}
