ALTER TABLE "users" ADD COLUMN "locale" text;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "ck_users_locale" CHECK ("users"."locale" in ('fr', 'en'));