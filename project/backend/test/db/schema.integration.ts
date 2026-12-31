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
import {
  accountConfirmationTokens,
  externalIdentities,
  serviceAuthorizationRequests,
  serviceConnections,
  sessionRefreshTokens,
  sessions,
  users,
  workflows,
} from "../../db/schema";
import { mvpWorkflow } from "../workflows/workflowExamples";
import { testServerUrl } from "./testDatabase";

const MIGRATIONS_FOLDER = "db/migrations";
const EXPIRES_AT = new Date("2030-01-02T03:04:05.678+02:00");
const DISCORD_CONNECTION = {
  serviceId: "discord",
  webhookUrlEncrypted: "chiffre-factice-webhook",
  scopes: ["webhook.incoming"],
  status: "connected",
} as const satisfies Pick<
  typeof serviceConnections.$inferInsert,
  "serviceId" | "webhookUrlEncrypted" | "scopes" | "status"
>;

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
    databaseUrl = testServerUrl().href;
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

  it("crée les tables des comptes, des connexions et des sessions sur une base vide", async () => {
    assert.deepEqual(await db.select().from(users), []);
    assert.deepEqual(await db.select().from(externalIdentities), []);
    assert.deepEqual(await db.select().from(serviceConnections), []);
    assert.deepEqual(await db.select().from(sessions), []);
    assert.deepEqual(await db.select().from(sessionRefreshTokens), []);
  });

  it("crée la table des workflows sur une base vide", async () => {
    assert.deepEqual(await db.select().from(workflows), []);
  });

  it("ajoute les sessions à une base peuplée jusqu'à C4 sans perdre de données", async () => {
    await pool.query("CREATE DATABASE locale_upgrade");
    const upgradeUrl = new URL(databaseUrl);
    upgradeUrl.pathname = "/locale_upgrade";
    const upgradePool = new Pool({ connectionString: upgradeUrl.href });
    const initialMigrations = await mkdtemp(
      join(tmpdir(), "area-u3-migration-"),
    );

    try {
      // Rejoue par étapes les migrations historiques et leurs entrées de journal.
      const journalPath = join(MIGRATIONS_FOLDER, "meta", "_journal.json");
      const journal = JSON.parse(await readFile(journalPath, "utf8")) as {
        entries: { tag: string }[];
      };
      const [
        firstMigration,
        localeMigration,
        confirmationMigration,
        connectionsMigration,
      ] = journal.entries;
      assert.equal(
        firstMigration.tag,
        "0000_account_and_external_identity_schema",
      );
      assert.equal(localeMigration.tag, "0001_account_locale");
      assert.equal(
        confirmationMigration.tag,
        "0002_account_confirmation_tokens",
      );
      await mkdir(join(initialMigrations, "meta"));

      async function applyHistoricalMigrations(
        entries: typeof journal.entries,
      ): Promise<void> {
        for (const { tag } of entries) {
          const fileName = `${tag}.sql`;
          await copyFile(
            join(MIGRATIONS_FOLDER, fileName),
            join(initialMigrations, fileName),
          );
        }
        await writeFile(
          join(initialMigrations, "meta", "_journal.json"),
          JSON.stringify({ ...journal, entries }),
        );
        await migratePostgres(drizzle(upgradePool), {
          migrationsFolder: initialMigrations,
        });
      }

      await applyHistoricalMigrations([firstMigration]);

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

      await applyHistoricalMigrations([firstMigration, localeMigration]);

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

      const {
        rows: [beforeConfirmation],
      } = await upgradePool.query<{ relation: string | null }>(
        "SELECT to_regclass('public.account_confirmation_tokens') AS relation",
      );
      assert.equal(beforeConfirmation.relation, null);
      const {
        rows: [localAccount],
      } = await upgradePool.query<Record<string, unknown>>(
        "UPDATE users SET locale = $1 WHERE username = $2 RETURNING *",
        ["fr", "local"],
      );
      await applyHistoricalMigrations([
        firstMigration,
        localeMigration,
        confirmationMigration,
      ]);
      const upgraded = drizzle(upgradePool);
      assert.deepEqual(
        await upgraded.select().from(accountConfirmationTokens),
        [],
      );
      assert.ok(typeof localAccount.id === "string");
      const [confirmation] = await upgraded
        .insert(accountConfirmationTokens)
        .values({
          userId: localAccount.id,
          tokenHash: "a".repeat(64),
          expiresAt: EXPIRES_AT,
        })
        .returning();
      const {
        rows: [beforeConnections],
      } = await upgradePool.query<{ relation: string | null }>(
        "SELECT to_regclass('public.service_connections') AS relation",
      );
      assert.equal(beforeConnections.relation, null);

      assert.equal(connectionsMigration.tag, "0003_service_connections");
      await applyHistoricalMigrations(journal.entries.slice(0, 4));
      assert.deepEqual(await upgraded.select().from(serviceConnections), []);
      const [connection] = await upgraded
        .insert(serviceConnections)
        .values({ userId: localAccount.id, ...DISCORD_CONNECTION })
        .returning();
      const {
        rows: [beforeSessions],
      } = await upgradePool.query<{ relation: string | null }>(
        "SELECT to_regclass('public.sessions') AS relation",
      );
      assert.equal(beforeSessions.relation, null);

      migrate(upgradeUrl.href);

      assert.deepEqual(
        (await upgradePool.query("SELECT * FROM users ORDER BY username")).rows,
        [localAccount, usersAfter[1]],
      );
      assert.deepEqual(
        (
          await upgradePool.query(
            "SELECT * FROM external_identities ORDER BY id",
          )
        ).rows,
        identitiesBefore,
      );
      assert.deepEqual(
        await upgraded.select().from(accountConfirmationTokens),
        [confirmation],
      );
      assert.deepEqual(await upgraded.select().from(serviceConnections), [
        connection,
      ]);
      assert.deepEqual(await upgraded.select().from(sessions), []);
      assert.deepEqual(await upgraded.select().from(sessionRefreshTokens), []);
    } finally {
      await upgradePool.end();
      await rm(initialMigrations, { recursive: true, force: true });
    }
  });

  it("autorise plusieurs services par compte et refuse le doublon d'un couple", async () => {
    const first = await createLocalUser("service-premier");
    const second = await createLocalUser("service-second");
    const [discord, google, otherDiscord] = await db
      .insert(serviceConnections)
      .values([
        { userId: first.id, ...DISCORD_CONNECTION },
        {
          userId: first.id,
          serviceId: "google",
          accessTokenEncrypted: "chiffre-factice-acces",
          refreshTokenEncrypted: "chiffre-factice-rafraichissement",
          scopes: ["lecture-factice"],
          expiresAt: EXPIRES_AT,
          status: "reconnect_required",
          account: "Compte de test",
        },
        { userId: second.id, ...DISCORD_CONNECTION },
      ])
      .returning();
    assert.equal(new Set([discord.id, google.id, otherDiscord.id]).size, 3);
    assert.equal(discord.accessTokenEncrypted, null);
    assert.equal(discord.expiresAt, null);
    assert.equal(
      discord.webhookUrlEncrypted,
      DISCORD_CONNECTION.webhookUrlEncrypted,
    );
    assert.deepEqual(discord.scopes, DISCORD_CONNECTION.scopes);
    assert.equal(google.webhookUrlEncrypted, null);
    assert.equal(
      google.refreshTokenEncrypted,
      "chiffre-factice-rafraichissement",
    );
    assert.deepEqual(google.expiresAt, EXPIRES_AT);
    assert.equal(google.status, "reconnect_required");
    await assert.rejects(
      db
        .insert(serviceConnections)
        .values({ userId: first.id, ...DISCORD_CONNECTION })
        .execute(),
      isConstraintViolation("23505", "uq_service_connections_user_service"),
    );
  });

  it("refuse les connexions orphelines et les statuts dérivés de l'API", async () => {
    await assert.rejects(
      db
        .insert(serviceConnections)
        .values({
          userId: "00000000-0000-0000-0000-000000000000",
          ...DISCORD_CONNECTION,
        })
        .execute(),
      isConstraintViolation("23503", "fk_service_connections_user_id"),
    );
    const user = await createLocalUser("service-statut");
    for (const status of ["not_connected", "not_required", "inconnu"]) {
      await assert.rejects(
        db.execute(sql`
          INSERT INTO service_connections (user_id, service_id, scopes, status)
          VALUES (${user.id}, 'discord', ARRAY[]::text[], ${status})
        `),
        isConstraintViolation("23514", "ck_service_connections_status"),
      );
    }
  });

  it("exige un credential non vide uniquement pour une connexion active", async () => {
    const user = await createLocalUser("service-credentials");
    const connection = {
      userId: user.id,
      serviceId: "service-factice",
      scopes: [],
      status: "connected",
    } satisfies typeof serviceConnections.$inferInsert;
    for (const credentials of [
      {},
      {
        accessTokenEncrypted: "",
        refreshTokenEncrypted: "",
        webhookUrlEncrypted: "",
      },
    ]) {
      await assert.rejects(
        db
          .insert(serviceConnections)
          .values({ ...connection, ...credentials })
          .execute(),
        isConstraintViolation(
          "23514",
          "ck_service_connections_connected_credentials",
        ),
      );
    }

    for (const column of [
      "accessTokenEncrypted",
      "refreshTokenEncrypted",
      "webhookUrlEncrypted",
    ] as const) {
      await db.insert(serviceConnections).values({
        ...connection,
        serviceId: `service-factice-${column}`,
        [column]: "credential-factice",
      });
    }
    const [reconnect] = await db
      .insert(serviceConnections)
      .values({ ...connection, status: "reconnect_required" })
      .returning();
    assert.equal(reconnect.status, "reconnect_required");
    assert.equal(reconnect.accessTokenEncrypted, null);
    assert.equal(reconnect.refreshTokenEncrypted, null);
    assert.equal(reconnect.webhookUrlEncrypted, null);
    await assert.rejects(
      db
        .update(serviceConnections)
        .set({ status: "connected" })
        .where(eq(serviceConnections.id, reconnect.id))
        .execute(),
      isConstraintViolation(
        "23514",
        "ck_service_connections_connected_credentials",
      ),
    );
  });

  it("supprime les connexions du compte supprimé et conserve celles des autres", async () => {
    const first = await createLocalUser("service-cascade");
    const second = await createLocalUser("service-conservation");
    const [, remaining] = await db
      .insert(serviceConnections)
      .values([
        { userId: first.id, ...DISCORD_CONNECTION },
        { userId: second.id, ...DISCORD_CONNECTION },
      ])
      .returning();
    await db.delete(users).where(eq(users.id, first.id));
    assert.deepEqual(
      await db
        .select()
        .from(serviceConnections)
        .where(eq(serviceConnections.userId, first.id)),
      [],
    );
    assert.deepEqual(
      await db
        .select()
        .from(serviceConnections)
        .where(eq(serviceConnections.userId, second.id)),
      [remaining],
    );
  });

  it("crée un workflow désactivé et le supprime avec son compte seulement", async () => {
    const first = await createLocalUser("workflow-cascade");
    const second = await createLocalUser("workflow-conservation");
    const [created, remaining] = await db
      .insert(workflows)
      .values(
        [first, second].map((user) => ({
          userId: user.id,
          name: "Photo de l'espace du jour",
          definition: mvpWorkflow(),
        })),
      )
      .returning();
    assert.equal(created.enabled, false);
    assert.deepEqual(created.definition, mvpWorkflow());

    await db.delete(users).where(eq(users.id, first.id));
    assert.deepEqual(
      await db.select().from(workflows).where(eq(workflows.userId, first.id)),
      [],
    );
    assert.deepEqual(
      await db.select().from(workflows).where(eq(workflows.userId, second.id)),
      [remaining],
    );
  });

  it("refuse un workflow sans compte correspondant", async () => {
    await assert.rejects(
      db.insert(workflows).values({
        userId: "00000000-0000-4000-8000-000000000000",
        name: "Workflow orphelin",
        definition: mvpWorkflow(),
      }),
      isConstraintViolation("23503", "fk_workflows_user_id"),
    );
  });

  it("stocke l'empreinte et les dates du jeton sans colonne de jeton brut", async () => {
    const user = await createLocalUser("jeton-confirmation");
    const tokenHash = "a".repeat(64);
    const [stored] = await db
      .insert(accountConfirmationTokens)
      .values({ userId: user.id, tokenHash, expiresAt: EXPIRES_AT })
      .returning();
    assert.deepEqual(stored, {
      userId: user.id,
      tokenHash,
      expiresAt: EXPIRES_AT,
      createdAt: stored.createdAt,
    });
    assert.ok(stored.createdAt instanceof Date);
    const { rows } = await pool.query(
      `SELECT column_name, data_type FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = $1
       ORDER BY ordinal_position`,
      ["account_confirmation_tokens"],
    );
    assert.deepEqual(rows, [
      { column_name: "user_id", data_type: "uuid" },
      { column_name: "token_hash", data_type: "text" },
      { column_name: "expires_at", data_type: "timestamp with time zone" },
      { column_name: "created_at", data_type: "timestamp with time zone" },
    ]);
  });

  it("interdit un second jeton pour un compte et une empreinte déjà utilisée", async () => {
    const first = await createLocalUser("jeton-unique");
    const second = await createLocalUser("autre-jeton");
    const tokenHash = "b".repeat(64);
    await db.insert(accountConfirmationTokens).values({
      userId: first.id,
      tokenHash,
      expiresAt: EXPIRES_AT,
    });
    await assert.rejects(
      db
        .insert(accountConfirmationTokens)
        .values({
          userId: first.id,
          tokenHash: "c".repeat(64),
          expiresAt: EXPIRES_AT,
        })
        .execute(),
      isConstraintViolation("23505", "pk_account_confirmation_tokens"),
    );
    await assert.rejects(
      db
        .insert(accountConfirmationTokens)
        .values({ userId: second.id, tokenHash, expiresAt: EXPIRES_AT })
        .execute(),
      isConstraintViolation("23505", "uq_account_confirmation_tokens_hash"),
    );
  });

  it("refuse un compte inexistant et une empreinte mal formée", async () => {
    await assert.rejects(
      db
        .insert(accountConfirmationTokens)
        .values({
          userId: "00000000-0000-0000-0000-000000000000",
          tokenHash: "d".repeat(64),
          expiresAt: EXPIRES_AT,
        })
        .execute(),
      isConstraintViolation("23503", "fk_account_confirmation_tokens_user_id"),
    );
    const user = await createLocalUser("empreinte-invalide");
    await assert.rejects(
      db
        .insert(accountConfirmationTokens)
        .values({
          userId: user.id,
          tokenHash: "jeton-brut-factice",
          expiresAt: EXPIRES_AT,
        })
        .execute(),
      isConstraintViolation("23514", "ck_account_confirmation_tokens_hash"),
    );
  });

  it("crée la table des demandes de connexion et refuse un compte, une empreinte ou un client invalide", async () => {
    assert.deepEqual(await db.select().from(serviceAuthorizationRequests), []);
    const request = {
      serviceId: "discord",
      client: "web",
      stateHash: "c".repeat(64),
      expiresAt: EXPIRES_AT,
    } as const;
    await assert.rejects(
      db
        .insert(serviceAuthorizationRequests)
        .values({ ...request, userId: "00000000-0000-0000-0000-000000000000" })
        .execute(),
      isConstraintViolation(
        "23503",
        "fk_service_authorization_requests_user_id",
      ),
    );
    const user = await createLocalUser("demande-invalide");
    for (const [invalid, constraint] of [
      [{ stateHash: "state-brut-factice" }, "state_hash"],
      [{ client: "desktop" as "web" }, "client"],
    ] as const) {
      await assert.rejects(
        db
          .insert(serviceAuthorizationRequests)
          .values({ ...request, userId: user.id, ...invalid })
          .execute(),
        isConstraintViolation(
          "23514",
          `ck_service_authorization_requests_${constraint}`,
        ),
      );
    }
  });

  it("supprime le jeton avec le compte", async () => {
    const user = await createLocalUser("jeton-cascade");
    await db.insert(accountConfirmationTokens).values({
      userId: user.id,
      tokenHash: "e".repeat(64),
      expiresAt: EXPIRES_AT,
    });
    await db.delete(users).where(eq(users.id, user.id));
    assert.deepEqual(
      await db
        .select()
        .from(accountConfirmationTokens)
        .where(eq(accountConfirmationTokens.userId, user.id)),
      [],
    );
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

  it("valide le rattachement, l'expiration et l'état de révocation d'une session", async () => {
    const user = await createLocalUser("session-constraints");
    await assert.rejects(
      db.insert(sessions).values({
        userId: "00000000-0000-0000-0000-000000000000",
        expiresAt: EXPIRES_AT,
      }),
      isConstraintViolation("23503", "fk_sessions_user_id"),
    );
    await assert.rejects(
      db.insert(sessions).values({
        userId: user.id,
        createdAt: EXPIRES_AT,
        expiresAt: EXPIRES_AT,
      }),
      isConstraintViolation("23514", "ck_sessions_expiration"),
    );

    const [session] = await db
      .insert(sessions)
      .values({ userId: user.id, expiresAt: EXPIRES_AT })
      .returning();
    assert.equal(session.revokedAt, null);
    assert.deepEqual(session.expiresAt, EXPIRES_AT);
    assert.ok(session.createdAt < session.expiresAt);
    const revokedAt = new Date();
    const [revoked] = await db
      .update(sessions)
      .set({ revokedAt })
      .where(eq(sessions.id, session.id))
      .returning();
    assert.deepEqual(revoked, { ...session, revokedAt });
  });

  it("conserve l'historique avec une empreinte unique et un seul jeton non consommé par session", async () => {
    const user = await createLocalUser("session-history");
    const [session, second] = await db
      .insert(sessions)
      .values([
        { userId: user.id, expiresAt: EXPIRES_AT },
        { userId: user.id, expiresAt: EXPIRES_AT },
      ])
      .returning();
    const tokenHash = "1".repeat(64);
    const nextHash = "2".repeat(64);
    await assert.rejects(
      db
        .insert(sessionRefreshTokens)
        .values({ sessionId: session.id, tokenHash: "jeton-brut-factice" }),
      isConstraintViolation("23514", "ck_session_refresh_tokens_hash"),
    );
    await assert.rejects(
      db.insert(sessionRefreshTokens).values({
        sessionId: "00000000-0000-0000-0000-000000000000",
        tokenHash,
      }),
      isConstraintViolation("23503", "fk_session_refresh_tokens_session_id"),
    );

    const [current] = await db
      .insert(sessionRefreshTokens)
      .values({ sessionId: session.id, tokenHash })
      .returning();
    assert.equal(current.consumedAt, null);
    await assert.rejects(
      db
        .insert(sessionRefreshTokens)
        .values({ sessionId: session.id, tokenHash: nextHash }),
      isConstraintViolation("23505", "uq_session_refresh_tokens_unconsumed"),
    );

    const consumedAt = new Date();
    await db
      .update(sessionRefreshTokens)
      .set({ consumedAt })
      .where(eq(sessionRefreshTokens.id, current.id));
    const [next] = await db
      .insert(sessionRefreshTokens)
      .values({ sessionId: session.id, tokenHash: nextHash })
      .returning();
    await assert.rejects(
      db
        .insert(sessionRefreshTokens)
        .values({ sessionId: second.id, tokenHash }),
      isConstraintViolation("23505", "uq_session_refresh_tokens_hash"),
    );
    await db
      .insert(sessionRefreshTokens)
      .values({ sessionId: second.id, tokenHash: "3".repeat(64) });
    assert.deepEqual(
      await db
        .select()
        .from(sessionRefreshTokens)
        .where(eq(sessionRefreshTokens.tokenHash, tokenHash)),
      [{ ...current, consumedAt }],
    );
    assert.equal(next.consumedAt, null);
  });

  it("supprime les sessions et leurs empreintes avec le compte en préservant un autre compte", async () => {
    const first = await createLocalUser("session-cascade");
    const other = await createLocalUser("session-cascade-other");
    const [removed, preserved] = await db
      .insert(sessions)
      .values([
        { userId: first.id, expiresAt: EXPIRES_AT },
        { userId: other.id, expiresAt: EXPIRES_AT },
      ])
      .returning();
    const tokens = await db
      .insert(sessionRefreshTokens)
      .values([
        {
          sessionId: removed.id,
          tokenHash: "4".repeat(64),
          consumedAt: new Date(),
        },
        { sessionId: removed.id, tokenHash: "5".repeat(64) },
        { sessionId: preserved.id, tokenHash: "6".repeat(64) },
      ])
      .returning();

    await db.delete(users).where(eq(users.id, first.id));
    assert.deepEqual(
      await db.select().from(sessions).where(eq(sessions.userId, first.id)),
      [],
    );
    assert.deepEqual(
      await db
        .select()
        .from(sessionRefreshTokens)
        .where(eq(sessionRefreshTokens.sessionId, removed.id)),
      [],
    );
    assert.deepEqual(
      await db.select().from(sessions).where(eq(sessions.userId, other.id)),
      [preserved],
    );
    assert.deepEqual(
      await db
        .select()
        .from(sessionRefreshTokens)
        .where(eq(sessionRefreshTokens.sessionId, preserved.id)),
      [tokens[2]],
    );
  });

  it("réapplique la commande sans dupliquer la migration ni les données", async () => {
    const user = await createLocalUser("reapplication");
    const [connection] = await db
      .insert(serviceConnections)
      .values({ userId: user.id, ...DISCORD_CONNECTION })
      .returning();
    const [token] = await db
      .insert(accountConfirmationTokens)
      .values({
        userId: user.id,
        tokenHash: "f".repeat(64),
        expiresAt: EXPIRES_AT,
      })
      .returning();
    const [session] = await db
      .insert(sessions)
      .values({ userId: user.id, expiresAt: EXPIRES_AT })
      .returning();
    const refreshTokens = await db
      .insert(sessionRefreshTokens)
      .values([
        {
          sessionId: session.id,
          tokenHash: "7".repeat(64),
          consumedAt: new Date(),
        },
        { sessionId: session.id, tokenHash: "8".repeat(64) },
      ])
      .returning();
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
      await db.select().from(sessions).where(eq(sessions.userId, user.id)),
      [session],
    );
    const persistedTokens = await db
      .select()
      .from(sessionRefreshTokens)
      .where(eq(sessionRefreshTokens.sessionId, session.id))
      .orderBy(sessionRefreshTokens.tokenHash);
    assert.deepEqual(persistedTokens, refreshTokens);
    assert.deepEqual(
      await db
        .select()
        .from(serviceConnections)
        .where(eq(serviceConnections.userId, user.id)),
      [connection],
    );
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
    assert.deepEqual(
      await db
        .select()
        .from(accountConfirmationTokens)
        .where(eq(accountConfirmationTokens.userId, user.id)),
      [token],
    );
  });
});
