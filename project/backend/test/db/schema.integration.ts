// Tests d'intégration : migrations et contraintes sur un PostgreSQL temporaire.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { count, eq, sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate as migratePostgres } from "drizzle-orm/node-postgres/migrator";
import { DatabaseError, Pool } from "pg";
import { externalIdentities, users } from "../../db/schema";

const MIGRATIONS_FOLDER = "db/migrations";

function isConstraintViolation(code: string, constraint: string) {
  return (error: unknown): boolean =>
    error instanceof Error &&
    error.cause instanceof DatabaseError &&
    error.cause.code === code &&
    error.cause.constraint === constraint;
}

describe("Migration des comptes PostgreSQL", () => {
  let pool: Pool;
  let db: NodePgDatabase;
  let databaseUrl: string;

  function migrate(connectionUrl = databaseUrl): void {
    execFileSync("./node_modules/.bin/drizzle-kit", ["migrate"], {
      env: { ...process.env, DATABASE_URL: connectionUrl },
      stdio: "inherit",
    });
  }

  async function createLocalUser(username: string) {
    const [user] = await db
      .insert(users)
      .values({
        email: `${username}@example.test`,
        username,
        passwordHash: "hash-factice",
      })
      .returning();
    return user;
  }

  before(async () => {
    const socket = process.env.AREA_TEST_POSTGRES_SOCKET;
    assert.ok(socket, "Lancer cette suite avec test/db/testPostgres.sh");
    const url = new URL("postgresql://area_test@localhost:5432/postgres");
    url.searchParams.set("host", socket);
    databaseUrl = url.href;
    pool = new Pool({ connectionString: databaseUrl });
    db = drizzle(pool);

    const {
      rows: [version],
    } = await pool.query<Record<string, string>>("SHOW server_version_num");
    assert.equal(Math.floor(Number(version.server_version_num) / 10000), 16);
    const {
      rows: [beforeMigration],
    } = await pool.query<{ total: number }>(
      "SELECT count(*)::int AS total FROM pg_tables WHERE schemaname IN ('public', 'drizzle')",
    );
    assert.equal(beforeMigration.total, 0);
    migrate();
  });

  after(async () => {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- pool reste indéfini si before échoue avant de le créer.
    await pool?.end();
  });

  it("crée les deux tables sur une base vide", async () => {
    assert.deepEqual(await db.select().from(users), []);
    assert.deepEqual(await db.select().from(externalIdentities), []);
  });

  it("met à niveau une base U3 peuplée sans perdre les comptes ni leurs identités", async () => {
    await pool.query("CREATE DATABASE locale_upgrade");
    const upgradeUrl = new URL(databaseUrl);
    upgradeUrl.pathname = "/locale_upgrade";
    const upgradePool = new Pool({ connectionString: upgradeUrl.href });
    const initialMigrations = await mkdtemp(
      join(tmpdir(), "area-u3-migration-"),
    );

    try {
      // Rejoue la migration historique et son entrée de journal sans les modifier.
      const journalPath = join(MIGRATIONS_FOLDER, "meta", "_journal.json");
      const journal = JSON.parse(await readFile(journalPath, "utf8")) as {
        entries: { tag: string }[];
      };
      const firstMigration = journal.entries[0];
      assert.equal(
        firstMigration.tag,
        "0000_account_and_external_identity_schema",
      );
      const initialSql = `${firstMigration.tag}.sql`;
      await mkdir(join(initialMigrations, "meta"));
      await copyFile(
        join(MIGRATIONS_FOLDER, initialSql),
        join(initialMigrations, initialSql),
      );
      await writeFile(
        join(initialMigrations, "meta", "_journal.json"),
        JSON.stringify({ ...journal, entries: [firstMigration] }),
      );
      await migratePostgres(drizzle(upgradePool), {
        migrationsFolder: initialMigrations,
      });

      await upgradePool.query(
        `INSERT INTO users (email, username, password_hash, confirmed)
         VALUES ($1, $2, $3, false), ($4, $5, NULL, true)`,
        [
          "local@example.test",
          "local",
          "hash-factice",
          "oidc@example.test",
          "oidc",
        ],
      );
      await upgradePool.query(
        `INSERT INTO external_identities (user_id, provider, sub)
         SELECT id, $2, $3 FROM users WHERE username = $1`,
        ["oidc", "google", "identite-u3"],
      );
      const { rows: usersBefore } = await upgradePool.query<
        Record<string, unknown>
      >("SELECT * FROM users ORDER BY username");
      const { rows: identitiesBefore } = await upgradePool.query(
        "SELECT * FROM external_identities ORDER BY id",
      );
      assert.equal(usersBefore.length, 2);
      assert.equal(identitiesBefore.length, 1);
      assert.ok(usersBefore.every((user) => !Object.hasOwn(user, "locale")));

      migrate(upgradeUrl.href);

      const { rows: usersAfter } = await upgradePool.query<
        Record<string, unknown>
      >("SELECT * FROM users ORDER BY username");
      const { rows: identitiesAfter } = await upgradePool.query(
        "SELECT * FROM external_identities ORDER BY id",
      );
      assert.deepEqual(
        usersAfter,
        usersBefore.map((user) => ({ ...user, locale: null })),
      );
      assert.deepEqual(identitiesAfter, identitiesBefore);
    } finally {
      await upgradePool.end();
      await rm(initialMigrations, { recursive: true, force: true });
    }
  });

  it("enregistre les préférences fr, en et NULL", async () => {
    const accounts = await db
      .insert(users)
      .values([
        { email: "fr@example.test", username: "langue-fr", locale: "fr" },
        { email: "en@example.test", username: "langue-en", locale: "en" },
        { email: "null@example.test", username: "sans-langue", locale: null },
      ])
      .returning({ username: users.username, locale: users.locale });
    assert.deepEqual(
      Object.fromEntries(
        accounts.map((account) => [account.username, account.locale]),
      ),
      { "langue-fr": "fr", "langue-en": "en", "sans-langue": null },
    );
  });

  it("refuse une préférence linguistique inconnue en base", async () => {
    await assert.rejects(
      db
        .insert(users)
        .values({
          email: "es@example.test",
          username: "langue-invalide",
          locale: sql`${"es"}`,
        })
        .execute(),
      isConstraintViolation("23514", "ck_users_locale"),
    );
  });

  it("crée un utilisateur local avec un UUID et un hash de mot de passe", async () => {
    const user = await createLocalUser("local");
    assert.match(user.id, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/);
    assert.equal(user.email, "local@example.test");
    assert.equal(user.username, "local");
    assert.equal(user.passwordHash, "hash-factice");
  });

  it("refuse un email dupliqué", async () => {
    const user = await createLocalUser("email-unique");
    await assert.rejects(
      db
        .insert(users)
        .values({ email: user.email, username: "autre-email" })
        .execute(),
      isConstraintViolation("23505", "uq_users_email"),
    );
  });

  it("refuse un nom d'utilisateur dupliqué", async () => {
    const user = await createLocalUser("nom-unique");
    await assert.rejects(
      db
        .insert(users)
        .values({ email: "autre-nom@example.test", username: user.username })
        .execute(),
      isConstraintViolation("23505", "uq_users_username"),
    );
  });

  it("crée un compte OIDC sans hash de mot de passe", async () => {
    const [user] = await db
      .insert(users)
      .values({ email: "oidc@example.test", username: "oidc", confirmed: true })
      .returning();
    const [identity] = await db
      .insert(externalIdentities)
      .values({ userId: user.id, provider: "google", sub: "oidc" })
      .returning();
    assert.equal(user.passwordHash, null);
    assert.equal(user.locale, null);
    assert.equal(user.confirmed, true);
    assert.equal(identity.userId, user.id);
  });

  it("marque un nouveau compte comme non confirmé par défaut", async () => {
    const user = await createLocalUser("non-confirme");
    assert.equal(user.confirmed, false);
  });

  it("rattache plusieurs identités distinctes au même utilisateur", async () => {
    const user = await createLocalUser("plusieurs-identites");
    const identities = await db
      .insert(externalIdentities)
      .values([
        { userId: user.id, provider: "google", sub: "identite-partagee" },
        {
          userId: user.id,
          provider: "autre-fournisseur",
          sub: "identite-partagee",
        },
        { userId: user.id, provider: "google", sub: "autre-identite" },
      ])
      .returning();
    assert.equal(identities.length, 3);
    assert.ok(identities.every((identity) => identity.userId === user.id));
  });

  it("refuse un couple fournisseur/sub déjà lié à un autre compte", async () => {
    const user = await createLocalUser("premiere-liaison");
    const otherUser = await createLocalUser("seconde-liaison");
    await db
      .insert(externalIdentities)
      .values({ userId: user.id, provider: "google", sub: "couple-unique" });
    await assert.rejects(
      db
        .insert(externalIdentities)
        .values({
          userId: otherUser.id,
          provider: "google",
          sub: "couple-unique",
        })
        .execute(),
      isConstraintViolation("23505", "uq_external_identities_provider_subject"),
    );
  });

  it("refuse une identité sans utilisateur correspondant", async () => {
    await assert.rejects(
      db
        .insert(externalIdentities)
        .values({
          userId: "00000000-0000-0000-0000-000000000000",
          provider: "google",
          sub: "identite-orpheline",
        })
        .execute(),
      isConstraintViolation("23503", "fk_external_identities_user_id"),
    );
  });

  it("supprime uniquement les identités de l'utilisateur supprimé", async () => {
    const user = await createLocalUser("suppression");
    const otherUser = await createLocalUser("conservation");
    await db.insert(externalIdentities).values([
      { userId: user.id, provider: "google", sub: "a-supprimer-1" },
      { userId: user.id, provider: "google", sub: "a-supprimer-2" },
      { userId: otherUser.id, provider: "google", sub: "a-conserver" },
    ]);
    await db.delete(users).where(eq(users.id, user.id));
    assert.deepEqual(
      await db
        .select()
        .from(externalIdentities)
        .where(eq(externalIdentities.userId, user.id)),
      [],
    );
    const remaining = await db
      .select()
      .from(externalIdentities)
      .where(eq(externalIdentities.userId, otherUser.id));
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].sub, "a-conserver");
  });

  it("réapplique la commande sans dupliquer la migration ni les données", async () => {
    const user = await createLocalUser("reapplication");
    const usersBefore = await db.select({ total: count() }).from(users);
    const identitiesBefore = await db
      .select({ total: count() })
      .from(externalIdentities);
    const journalQuery =
      "SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id";
    const journalBefore = await pool.query<{ hash: string }>(journalQuery);
    const migrations = readMigrationFiles({
      migrationsFolder: MIGRATIONS_FOLDER,
    });
    assert.deepEqual(
      journalBefore.rows.map((entry) => entry.hash),
      migrations.map((migration) => migration.hash),
    );

    migrate();

    const journalAfter = await pool.query(journalQuery);
    assert.deepEqual(journalAfter.rows, journalBefore.rows);
    assert.deepEqual(
      await db.select({ total: count() }).from(users),
      usersBefore,
    );
    assert.deepEqual(
      await db.select({ total: count() }).from(externalIdentities),
      identitiesBefore,
    );
    assert.deepEqual(
      await db.select().from(users).where(eq(users.id, user.id)),
      [user],
    );
  });
});
