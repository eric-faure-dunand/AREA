// Vérifie le contrat déclaré par le schéma TypeScript sans connexion à la base.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getTableConfig, PgDialect } from "drizzle-orm/pg-core";
import {
  accountConfirmationTokens,
  externalIdentities,
  serviceConnections,
  sessionRefreshTokens,
  sessions,
  users,
  workflows,
} from "../../db/schema";

describe("Schéma Drizzle des comptes", () => {
  it("utilise le compte comme clé du jeton et laisse le service fixer l'expiration", () => {
    const { primaryKeys, uniqueConstraints } = getTableConfig(
      accountConfirmationTokens,
    );
    assert.deepEqual(
      primaryKeys.map((key) => key.columns.map((column) => column.name)),
      [["user_id"]],
    );
    assert.deepEqual(
      uniqueConstraints.map((key) => key.columns.map((column) => column.name)),
      [["token_hash"]],
    );
    assert.equal(accountConfirmationTokens.expiresAt.notNull, true);
    assert.equal(accountConfirmationTokens.expiresAt.hasDefault, false);
  });

  it("déclare la langue du compte comme texte nullable sans valeur par défaut", () => {
    const { checks } = getTableConfig(users);
    assert.equal(users.locale.getSQLType(), "text");
    assert.equal(users.locale.notNull, false);
    assert.equal(users.locale.hasDefault, false);
    assert.deepEqual(users.locale.enumValues, ["fr", "en"]);
    assert.ok(
      checks.some((constraint) => constraint.name === "ck_users_locale"),
    );
  });

  it("déclare une clé primaire UUID générée et des horodatages par table", () => {
    for (const table of [users, externalIdentities, serviceConnections]) {
      const { name, primaryKeys } = getTableConfig(table);
      assert.deepEqual(
        primaryKeys.map((key) => ({
          name: key.getName(),
          columns: key.columns.map((column) => column.name),
        })),
        [{ name: `pk_${name}`, columns: ["id"] }],
      );
      assert.equal(table.id.getSQLType(), "uuid");
      assert.equal(table.id.hasDefault, true);

      for (const [column, name] of [
        [table.createdAt, "created_at"],
        [table.updatedAt, "updated_at"],
      ] as const) {
        assert.equal(column.name, name);
        assert.equal(column.getSQLType(), "timestamp with time zone");
        assert.equal(column.notNull, true);
        assert.equal(column.hasDefault, true);
      }
    }
  });

  it("déclare les contraintes nommées utilisées pour identifier les collisions", () => {
    const userConstraints = getTableConfig(users).uniqueConstraints;
    const identityConstraints =
      getTableConfig(externalIdentities).uniqueConstraints;
    assert.deepEqual(
      Object.fromEntries(
        userConstraints.map((constraint) => [
          constraint.getName(),
          constraint.columns.map((column) => column.name),
        ]),
      ),
      { uq_users_email: ["email"], uq_users_username: ["username"] },
    );
    assert.deepEqual(
      identityConstraints.map((constraint) => ({
        name: constraint.getName(),
        columns: constraint.columns.map((column) => column.name),
      })),
      [
        {
          name: "uq_external_identities_provider_subject",
          columns: ["provider", "sub"],
        },
      ],
    );
  });

  it("déclare le rattachement obligatoire de l'identité au compte", () => {
    const { foreignKeys } = getTableConfig(externalIdentities);
    assert.equal(foreignKeys.length, 1);

    const [foreignKey] = foreignKeys;
    const reference = foreignKey.reference();
    assert.equal(foreignKey.getName(), "fk_external_identities_user_id");
    assert.deepEqual(
      reference.columns.map((column) => column.name),
      ["user_id"],
    );
    assert.equal(reference.foreignTable, users);
    assert.deepEqual(
      reference.foreignColumns.map((column) => column.name),
      ["id"],
    );
    assert.equal(externalIdentities.userId.notNull, true);
    assert.equal(foreignKey.onDelete, "cascade");
  });
});

describe("Schéma Drizzle des connexions aux services", () => {
  it("identifie une connexion par utilisateur et service et la rattache au compte", () => {
    const { uniqueConstraints, foreignKeys } =
      getTableConfig(serviceConnections);
    assert.deepEqual(
      uniqueConstraints.map((constraint) => [
        constraint.getName(),
        ...constraint.columns.map((column) => column.name),
      ]),
      [["uq_service_connections_user_service", "user_id", "service_id"]],
    );
    assert.equal(foreignKeys.length, 1);
    const [foreignKey] = foreignKeys;
    const reference = foreignKey.reference();
    assert.equal(foreignKey.getName(), "fk_service_connections_user_id");
    assert.deepEqual(
      reference.columns.map((column) => column.name),
      ["user_id"],
    );
    assert.equal(reference.foreignTable, users);
    assert.deepEqual(
      reference.foreignColumns.map((column) => column.name),
      ["id"],
    );
    assert.equal(foreignKey.onDelete, "cascade");
  });

  it("déclare les statuts et les colonnes de credentials chiffrés", () => {
    const { checks } = getTableConfig(serviceConnections);
    assert.deepEqual(
      checks.map(({ name }) => name),
      [
        "ck_service_connections_status",
        "ck_service_connections_connected_credentials",
      ],
    );
    assert.deepEqual(serviceConnections.status.enumValues, [
      "connected",
      "reconnect_required",
    ]);
    assert.equal(serviceConnections.status.notNull, true);
    assert.equal(serviceConnections.scopes.getSQLType(), "text[]");
    assert.equal(serviceConnections.scopes.notNull, true);
    assert.equal(serviceConnections.expiresAt.notNull, false);
    for (const column of [
      serviceConnections.accessTokenEncrypted,
      serviceConnections.refreshTokenEncrypted,
      serviceConnections.webhookUrlEncrypted,
    ]) {
      assert.equal(column.getSQLType(), "text");
      assert.equal(column.notNull, false);
    }
  });
});

describe("Schéma Drizzle des sessions", () => {
  it("déclare la clé de session, l'expiration absolue et les cascades", () => {
    const sessionConfig = getTableConfig(sessions);
    const refreshConfig = getTableConfig(sessionRefreshTokens);
    assert.deepEqual(
      sessionConfig.primaryKeys[0].columns.map((column) => column.name),
      ["id"],
    );
    assert.equal(sessions.id.getSQLType(), "uuid");
    assert.equal(sessions.id.hasDefault, true);
    assert.equal(sessions.createdAt.getSQLType(), "timestamp with time zone");
    assert.equal(sessions.expiresAt.notNull, true);
    assert.equal(sessions.expiresAt.hasDefault, false);
    assert.equal(sessions.revokedAt.notNull, false);
    assert.equal(sessionConfig.foreignKeys[0].reference().foreignTable, users);
    assert.equal(
      refreshConfig.foreignKeys[0].reference().foreignTable,
      sessions,
    );
    assert.equal(sessionConfig.foreignKeys[0].onDelete, "cascade");
    assert.equal(refreshConfig.foreignKeys[0].onDelete, "cascade");
  });

  it("stocke uniquement l'empreinte et limite les entrées non consommées par session", () => {
    const { columns, indexes, uniqueConstraints } =
      getTableConfig(sessionRefreshTokens);
    assert.deepEqual(
      columns.map((column) => column.name),
      ["id", "session_id", "token_hash", "created_at", "consumed_at"],
    );
    assert.deepEqual(
      uniqueConstraints[0].columns.map((column) => column.name),
      ["token_hash"],
    );
    const currentTokenIndex = indexes.find(
      ({ config }) => config.name === "uq_session_refresh_tokens_unconsumed",
    );
    assert.ok(currentTokenIndex?.config.where);
    assert.equal(currentTokenIndex.config.unique, true);
    assert.equal(
      new PgDialect().sqlToQuery(currentTokenIndex.config.where).sql,
      '"session_refresh_tokens"."consumed_at" is null',
    );
  });
});

describe("Schéma Drizzle des workflows", () => {
  it("rattache le workflow au compte, supprimé avec lui", () => {
    const { primaryKeys, foreignKeys, indexes } = getTableConfig(workflows);
    assert.deepEqual(
      primaryKeys.map((key) => key.columns.map((column) => column.name)),
      [["id"]],
    );
    assert.equal(workflows.id.getSQLType(), "uuid");
    assert.equal(workflows.id.hasDefault, true);
    assert.equal(foreignKeys[0].getName(), "fk_workflows_user_id");
    assert.equal(foreignKeys[0].reference().foreignTable, users);
    assert.equal(foreignKeys[0].onDelete, "cascade");
    assert.deepEqual(
      indexes.map((index) => index.config.name),
      ["idx_workflows_user_id"],
    );
  });

  it("stocke la définition en JSONB et crée le workflow désactivé", () => {
    assert.equal(workflows.definition.getSQLType(), "jsonb");
    assert.equal(workflows.definition.notNull, true);
    assert.equal(workflows.name.notNull, true);
    assert.equal(workflows.enabled.notNull, true);
    assert.equal(workflows.enabled.default, false);
    for (const column of [workflows.createdAt, workflows.updatedAt]) {
      assert.equal(column.getSQLType(), "timestamp with time zone");
      assert.equal(column.notNull, true);
      assert.equal(column.hasDefault, true);
    }
  });
});
