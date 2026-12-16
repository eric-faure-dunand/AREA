CREATE TABLE "account_confirmation_tokens" (
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_account_confirmation_tokens" PRIMARY KEY("user_id"),
	CONSTRAINT "uq_account_confirmation_tokens_hash" UNIQUE("token_hash"),
	CONSTRAINT "ck_account_confirmation_tokens_hash" CHECK ("account_confirmation_tokens"."token_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "account_confirmation_tokens" ADD CONSTRAINT "fk_account_confirmation_tokens_user_id" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;