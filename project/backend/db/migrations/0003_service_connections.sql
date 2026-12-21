CREATE TABLE "service_connections" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"service_id" text NOT NULL,
	"access_token_encrypted" text,
	"refresh_token_encrypted" text,
	"webhook_url_encrypted" text,
	"scopes" text[] NOT NULL,
	"expires_at" timestamp with time zone,
	"status" text NOT NULL,
	"account" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_service_connections" PRIMARY KEY("id"),
	CONSTRAINT "uq_service_connections_user_service" UNIQUE("user_id","service_id"),
	CONSTRAINT "ck_service_connections_status" CHECK ("service_connections"."status" in ('connected', 'reconnect_required')),
	CONSTRAINT "ck_service_connections_connected_credentials" CHECK ("service_connections"."status" <> 'connected' or coalesce(
        nullif("service_connections"."access_token_encrypted", ''),
        nullif("service_connections"."refresh_token_encrypted", ''),
        nullif("service_connections"."webhook_url_encrypted", '')
      ) is not null)
);
--> statement-breakpoint
ALTER TABLE "service_connections" ADD CONSTRAINT "fk_service_connections_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;