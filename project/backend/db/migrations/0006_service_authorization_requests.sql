CREATE TABLE "service_authorization_requests" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"state_hash" text NOT NULL,
	"user_id" uuid NOT NULL,
	"service_id" text NOT NULL,
	"client" text NOT NULL,
	"return_to" text,
	"code_verifier_encrypted" text,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_service_authorization_requests" PRIMARY KEY("id"),
	CONSTRAINT "uq_service_authorization_requests_state_hash" UNIQUE("state_hash"),
	CONSTRAINT "ck_service_authorization_requests_state_hash" CHECK ("service_authorization_requests"."state_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "ck_service_authorization_requests_client" CHECK ("service_authorization_requests"."client" in ('web', 'mobile'))
);
--> statement-breakpoint
ALTER TABLE "service_authorization_requests" ADD CONSTRAINT "fk_service_authorization_requests_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_service_authorization_requests_user_id" ON "service_authorization_requests" USING btree ("user_id");