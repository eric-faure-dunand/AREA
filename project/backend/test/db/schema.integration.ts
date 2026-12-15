// Tests d'intégration : migrations et contraintes sur un PostgreSQL temporaire.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { after, before, describe, it } from "node:test";
import { count, eq } from "drizzle-orm";
import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
import { DatabaseError, Pool } from "pg";
import { externalIdentities, users } from "../../db/schema";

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

  function migrate(): void {
    execFileSync("./node_modules/.bin/drizzle-kit", ["migrate"], {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: "inherit",
    });
  }

  async function createLocalUser(username: string) {
    const [user] = await db.insert(users)
      .values({ email: `${username}@example.test`, username, passwordHash: "hash-factice" })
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

    const { rows: [version] } = await pool.query("SHOW server_version_num");
    assert.equal(Math.floor(Number(version.server_version_num) / 10000), 16);
    const { rows: [beforeMigration] } = await pool.query(
      "SELECT count(*)::int AS total FROM pg_tables WHERE schemaname IN ('public', 'drizzle')",
    );
    assert.equal(beforeMigration.total, 0);
    migrate();
  });

  after(async () => {
    await pool?.end();
  });

  it("crée les deux tables sur une base vide", async () => {
    assert.deepEqual(await db.select().from(users), []);
    assert.deepEqual(await db.select().from(externalIdentities), []);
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
      db.insert(users).values({ email: user.email, username: "autre-email" }).execute(),
      isConstraintViolation("23505", "uq_users_email"),
    );
  });

  it("refuse un nom d'utilisateur dupliqué", async () => {
    const user = await createLocalUser("nom-unique");
    await assert.rejects(
      db.insert(users).values({ email: "autre-nom@example.test", username: user.username }).execute(),
      isConstraintViolation("23505", "uq_users_username"),
    );
  });

  it("crée un compte OIDC sans hash de mot de passe", async () => {
    const [user] = await db.insert(users)
      .values({ email: "oidc@example.test", username: "oidc", confirmed: true })
      .returning();
    const [identity] = await db.insert(externalIdentities)
      .values({ userId: user.id, provider: "google", sub: "oidc" })
      .returning();
    assert.equal(user.passwordHash, null);
    assert.equal(user.confirmed, true);
    assert.equal(identity.userId, user.id);
  });

  it("marque un nouveau compte comme non confirmé par défaut", async () => {
    const user = await createLocalUser("non-confirme");
    assert.equal(user.confirmed, false);
  });

  it("rattache plusieurs identités distinctes au même utilisateur", async () => {
    const user = await createLocalUser("plusieurs-identites");
    const identities = await db.insert(externalIdentities).values([
      { userId: user.id, provider: "google", sub: "identite-partagee" },
      { userId: user.id, provider: "autre-fournisseur", sub: "identite-partagee" },
      { userId: user.id, provider: "google", sub: "autre-identite" },
    ]).returning();
    assert.equal(identities.length, 3);
    assert.ok(identities.every((identity) => identity.userId === user.id));
  });

  it("refuse un couple fournisseur/sub déjà lié à un autre compte", async () => {
    const user = await createLocalUser("premiere-liaison");
    const otherUser = await createLocalUser("seconde-liaison");
    await db.insert(externalIdentities)
      .values({ userId: user.id, provider: "google", sub: "couple-unique" });
    await assert.rejects(
      db.insert(externalIdentities)
        .values({ userId: otherUser.id, provider: "google", sub: "couple-unique" }).execute(),
      isConstraintViolation("23505", "uq_external_identities_provider_subject"),
    );
  });

  it("refuse une identité sans utilisateur correspondant", async () => {
    await assert.rejects(
      db.insert(externalIdentities).values({
        userId: "00000000-0000-0000-0000-000000000000",
        provider: "google",
        sub: "identite-orpheline",
      }).execute(),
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
    assert.deepEqual(await db.select().from(externalIdentities)
      .where(eq(externalIdentities.userId, user.id)), []);
    const remaining = await db.select().from(externalIdentities)
      .where(eq(externalIdentities.userId, otherUser.id));
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].sub, "a-conserver");
  });

  it("réapplique la commande sans dupliquer la migration ni les données", async () => {
    const user = await createLocalUser("reapplication");
    const usersBefore = await db.select({ total: count() }).from(users);
    const identitiesBefore = await db.select({ total: count() }).from(externalIdentities);
    const journalBefore = await pool.query("SELECT hash, created_at FROM drizzle.__drizzle_migrations");
    assert.equal(journalBefore.rowCount, 1);

    migrate();

    const journalAfter = await pool.query("SELECT hash, created_at FROM drizzle.__drizzle_migrations");
    assert.deepEqual(journalAfter.rows, journalBefore.rows);
    assert.deepEqual(await db.select({ total: count() }).from(users), usersBefore);
    assert.deepEqual(await db.select({ total: count() }).from(externalIdentities), identitiesBefore);
    assert.deepEqual(await db.select().from(users).where(eq(users.id, user.id)), [user]);
  });
});
