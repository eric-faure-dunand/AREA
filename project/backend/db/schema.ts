import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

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
