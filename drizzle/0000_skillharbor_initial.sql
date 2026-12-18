CREATE SCHEMA "skillharbor";
--> statement-breakpoint
CREATE TYPE "skillharbor"."user_role" AS ENUM('customer', 'provider');--> statement-breakpoint
CREATE TYPE "skillharbor"."payment_status" AS ENUM('simulated_paid', 'simulated_refunded');--> statement-breakpoint
CREATE TYPE "skillharbor"."request_status" AS ENUM('requested', 'quoted', 'accepted', 'scheduled', 'completed', 'cancelled');--> statement-breakpoint
CREATE TABLE "skillharbor"."users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(120) NOT NULL,
	"role" "skillharbor"."user_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skillharbor"."providers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"category" varchar(70) NOT NULL,
	"city" varchar(80) NOT NULL,
	"bio" text NOT NULL,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"rate" integer NOT NULL,
	"experience" integer DEFAULT 0 NOT NULL,
	"working_days" jsonb DEFAULT '[1,2,3,4,5,6]'::jsonb NOT NULL,
	"start_hour" integer DEFAULT 9 NOT NULL,
	"end_hour" integer DEFAULT 17 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "providers_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "providers_rate_positive" CHECK ("skillharbor"."providers"."rate" > 0),
	CONSTRAINT "providers_hours_valid" CHECK ("skillharbor"."providers"."start_hour" >= 0 and "skillharbor"."providers"."end_hour" <= 24 and "skillharbor"."providers"."start_hour" < "skillharbor"."providers"."end_hour")
);
--> statement-breakpoint
CREATE TABLE "skillharbor"."simulated_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"status" "skillharbor"."payment_status" DEFAULT 'simulated_paid' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "simulated_payments_request_id_unique" UNIQUE("request_id"),
	CONSTRAINT "payments_amount_positive" CHECK ("skillharbor"."simulated_payments"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "skillharbor"."service_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"provider_id" uuid NOT NULL,
	"title" varchar(160) NOT NULL,
	"description" text NOT NULL,
	"budget" integer NOT NULL,
	"status" "skillharbor"."request_status" DEFAULT 'requested' NOT NULL,
	"quote_amount" integer,
	"quote_note" text,
	"duration_minutes" integer,
	"start_at" timestamp with time zone,
	"end_at" timestamp with time zone,
	"cancellation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "requests_budget_positive" CHECK ("skillharbor"."service_requests"."budget" > 0),
	CONSTRAINT "requests_quote_positive" CHECK ("skillharbor"."service_requests"."quote_amount" is null or "skillharbor"."service_requests"."quote_amount" > 0),
	CONSTRAINT "requests_times_valid" CHECK (("skillharbor"."service_requests"."start_at" is null and "skillharbor"."service_requests"."end_at" is null) or ("skillharbor"."service_requests"."start_at" is not null and "skillharbor"."service_requests"."end_at" is not null and "skillharbor"."service_requests"."start_at" < "skillharbor"."service_requests"."end_at"))
);
--> statement-breakpoint
CREATE TABLE "skillharbor"."provider_interests" (
	"customer_id" uuid NOT NULL,
	"provider_id" uuid NOT NULL,
	"views" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_interests_customer_id_provider_id_pk" PRIMARY KEY("customer_id","provider_id")
);
--> statement-breakpoint
CREATE TABLE "skillharbor"."messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"sender_id" uuid NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skillharbor"."reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"provider_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"rating" integer NOT NULL,
	"body" text NOT NULL,
	"response" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reviews_request_id_unique" UNIQUE("request_id"),
	CONSTRAINT "review_rating_range" CHECK ("skillharbor"."reviews"."rating" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "skillharbor"."providers" ADD CONSTRAINT "providers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "skillharbor"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skillharbor"."simulated_payments" ADD CONSTRAINT "simulated_payments_request_id_service_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "skillharbor"."service_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skillharbor"."service_requests" ADD CONSTRAINT "service_requests_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "skillharbor"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skillharbor"."service_requests" ADD CONSTRAINT "service_requests_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "skillharbor"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skillharbor"."provider_interests" ADD CONSTRAINT "provider_interests_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "skillharbor"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skillharbor"."provider_interests" ADD CONSTRAINT "provider_interests_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "skillharbor"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skillharbor"."messages" ADD CONSTRAINT "messages_request_id_service_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "skillharbor"."service_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skillharbor"."messages" ADD CONSTRAINT "messages_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "skillharbor"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skillharbor"."reviews" ADD CONSTRAINT "reviews_request_id_service_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "skillharbor"."service_requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skillharbor"."reviews" ADD CONSTRAINT "reviews_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "skillharbor"."providers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skillharbor"."reviews" ADD CONSTRAINT "reviews_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "skillharbor"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "providers_search_idx" ON "skillharbor"."providers" USING btree ("category","city","active");--> statement-breakpoint
CREATE INDEX "requests_customer_idx" ON "skillharbor"."service_requests" USING btree ("customer_id","status");--> statement-breakpoint
CREATE INDEX "requests_provider_idx" ON "skillharbor"."service_requests" USING btree ("provider_id","status","start_at");--> statement-breakpoint
CREATE INDEX "messages_request_idx" ON "skillharbor"."messages" USING btree ("request_id","created_at");--> statement-breakpoint
CREATE INDEX "reviews_provider_idx" ON "skillharbor"."reviews" USING btree ("provider_id");
--> statement-breakpoint
-- NestJS exclusively authorizes business-data access. Restrict only our own schema.
ALTER TABLE "skillharbor"."users" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "skillharbor"."providers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "skillharbor"."service_requests" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "skillharbor"."simulated_payments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "skillharbor"."messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "skillharbor"."reviews" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "skillharbor"."provider_interests" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON SCHEMA "skillharbor" FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA "skillharbor" FROM PUBLIC;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON SCHEMA skillharbor FROM anon';
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA skillharbor FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON SCHEMA skillharbor FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA skillharbor FROM authenticated';
  END IF;
END $$;
