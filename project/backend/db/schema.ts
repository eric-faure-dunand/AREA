import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { WorkflowDefinition } from "../src/workflows/workflowDefinition";

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().notNull(),
    email: text("email").notNull(),
    username: text("username").notNull(),
    locale: text("locale", { enum: ["fr", "en"] }),
    passwordHash: text("password_hash"),
    confirmed: boolean("confirmed").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ name: "pk_users", columns: [table.id] }),
    unique("uq_users_email").on(table.email),
    unique("uq_users_username").on(table.username),
    check("ck_users_locale", sql`${table.locale} in ('fr', 'en')`),
  ],
);

export const externalIdentities = pgTable(
  "external_identities",
  {
    id: uuid("id").defaultRandom().notNull(),
    userId: uuid("user_id").notNull(),
    provider: text("provider").notNull(),
    sub: text("sub").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ name: "pk_external_identities", columns: [table.id] }),
    unique("uq_external_identities_provider_subject").on(
      table.provider,
      table.sub,
    ),
    foreignKey({
      name: "fk_external_identities_user_id",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
  ],
);

export const accountConfirmationTokens = pgTable(
  "account_confirmation_tokens",
  {
    userId: uuid("user_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      name: "pk_account_confirmation_tokens",
      columns: [table.userId],
    }),
    unique("uq_account_confirmation_tokens_hash").on(table.tokenHash),
    check(
      "ck_account_confirmation_tokens_hash",
      sql`${table.tokenHash} ~ '^[0-9a-f]{64}$'`,
    ),
    foreignKey({
      name: "fk_account_confirmation_tokens_user_id",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
  ],
);

export const serviceConnections = pgTable(
  "service_connections",
  {
    id: uuid("id").defaultRandom().notNull(),
    userId: uuid("user_id").notNull(),
    serviceId: text("service_id").notNull(),
    accessTokenEncrypted: text("access_token_encrypted"),
    refreshTokenEncrypted: text("refresh_token_encrypted"),
    webhookUrlEncrypted: text("webhook_url_encrypted"),
    scopes: text("scopes").array().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    status: text("status", {
      enum: ["connected", "reconnect_required"],
    }).notNull(),
    account: text("account"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ name: "pk_service_connections", columns: [table.id] }),
    unique("uq_service_connections_user_service").on(
      table.userId,
      table.serviceId,
    ),
    foreignKey({
      name: "fk_service_connections_user_id",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    check(
      "ck_service_connections_status",
      sql`${table.status} in ('connected', 'reconnect_required')`,
    ),
    check(
      "ck_service_connections_connected_credentials",
      sql`${table.status} <> 'connected' or coalesce(
        nullif(${table.accessTokenEncrypted}, ''),
        nullif(${table.refreshTokenEncrypted}, ''),
        nullif(${table.webhookUrlEncrypted}, '')
      ) is not null`,
    ),
  ],
);

// Demande de connexion à un service en attente du retour du fournisseur (C5).
// Le `state` sert de ticket à usage unique (C6) : seule son empreinte est stockée.
export const serviceAuthorizationRequests = pgTable(
  "service_authorization_requests",
  {
    id: uuid("id").defaultRandom().notNull(),
    stateHash: text("state_hash").notNull(),
    userId: uuid("user_id").notNull(),
    serviceId: text("service_id").notNull(),
    client: text("client", { enum: ["web", "mobile"] }).notNull(),
    returnTo: text("return_to"),
    codeVerifierEncrypted: text("code_verifier_encrypted"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      name: "pk_service_authorization_requests",
      columns: [table.id],
    }),
    unique("uq_service_authorization_requests_state_hash").on(table.stateHash),
    check(
      "ck_service_authorization_requests_state_hash",
      sql`${table.stateHash} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      "ck_service_authorization_requests_client",
      sql`${table.client} in ('web', 'mobile')`,
    ),
    foreignKey({
      name: "fk_service_authorization_requests_user_id",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    index("idx_service_authorization_requests_user_id").on(table.userId),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().notNull(),
    userId: uuid("user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ name: "pk_sessions", columns: [table.id] }),
    foreignKey({
      name: "fk_sessions_user_id",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    index("idx_sessions_user_id").on(table.userId),
    check(
      "ck_sessions_expiration",
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
  ],
);

export const sessionRefreshTokens = pgTable(
  "session_refresh_tokens",
  {
    id: uuid("id").defaultRandom().notNull(),
    sessionId: uuid("session_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ name: "pk_session_refresh_tokens", columns: [table.id] }),
    foreignKey({
      name: "fk_session_refresh_tokens_session_id",
      columns: [table.sessionId],
      foreignColumns: [sessions.id],
    }).onDelete("cascade"),
    unique("uq_session_refresh_tokens_hash").on(table.tokenHash),
    index("idx_session_refresh_tokens_session_id").on(table.sessionId),
    uniqueIndex("uq_session_refresh_tokens_unconsumed")
      .on(table.sessionId)
      .where(sql`${table.consumedAt} is null`),
    check(
      "ck_session_refresh_tokens_hash",
      sql`${table.tokenHash} ~ '^[0-9a-f]{64}$'`,
    ),
  ],
);

// La définition est un seul document JSONB, relu en une lecture (doc/RNCP/C12.md,
// preuve 2) ; sa forme est contrôlée par les DTO avant l'enregistrement.
export const workflows = pgTable(
  "workflows",
  {
    id: uuid("id").defaultRandom().notNull(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    enabled: boolean("enabled").default(false).notNull(),
    definition: jsonb("definition").$type<WorkflowDefinition>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ name: "pk_workflows", columns: [table.id] }),
    foreignKey({
      name: "fk_workflows_user_id",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    index("idx_workflows_user_id").on(table.userId),
  ],
);
