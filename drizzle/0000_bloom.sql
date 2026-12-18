CREATE SCHEMA "bloom";
--> statement-breakpoint
CREATE TYPE "bloom"."user_role" AS ENUM('customer', 'provider');--> statement-breakpoint
CREATE TABLE "bloom"."users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(120) NOT NULL,
	"role" "bloom"."user_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bloom"."favorites" (
	"customer" uuid NOT NULL,
	"salon" uuid NOT NULL,
	CONSTRAINT "favorites_customer_salon_pk" PRIMARY KEY("customer","salon")
);
--> statement-breakpoint
CREATE TABLE "bloom"."reviews" (
	"booking" uuid PRIMARY KEY NOT NULL,
	"stars" integer NOT NULL,
	"comment" text NOT NULL,
	"reply" text
);
--> statement-breakpoint
CREATE TABLE "bloom"."bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salon" uuid NOT NULL,
	"customer" uuid NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"date" date NOT NULL,
	"segments" jsonb NOT NULL,
	"status" text DEFAULT 'confirmed' NOT NULL,
	"reason" text
);
--> statement-breakpoint
CREATE TABLE "bloom"."mail" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipient" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"due" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bloom"."salons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner" uuid NOT NULL,
	"email" text NOT NULL,
	"data" jsonb NOT NULL,
	"version" uuid DEFAULT gen_random_uuid() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bloom"."favorites" ADD CONSTRAINT "favorites_customer_users_id_fk" FOREIGN KEY ("customer") REFERENCES "bloom"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloom"."favorites" ADD CONSTRAINT "favorites_salon_salons_id_fk" FOREIGN KEY ("salon") REFERENCES "bloom"."salons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloom"."reviews" ADD CONSTRAINT "reviews_booking_bookings_id_fk" FOREIGN KEY ("booking") REFERENCES "bloom"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloom"."bookings" ADD CONSTRAINT "bookings_salon_salons_id_fk" FOREIGN KEY ("salon") REFERENCES "bloom"."salons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloom"."bookings" ADD CONSTRAINT "bookings_customer_users_id_fk" FOREIGN KEY ("customer") REFERENCES "bloom"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloom"."salons" ADD CONSTRAINT "salons_owner_users_id_fk" FOREIGN KEY ("owner") REFERENCES "bloom"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "day" ON "bloom"."bookings" USING btree ("salon","date");--> statement-breakpoint
CREATE INDEX "client" ON "bloom"."bookings" USING btree ("customer");
--> statement-breakpoint
ALTER TABLE "bloom"."users" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "bloom"."favorites" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "bloom"."bookings" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "bloom"."salons" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "bloom"."reviews" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "bloom"."mail" ENABLE ROW LEVEL SECURITY;
