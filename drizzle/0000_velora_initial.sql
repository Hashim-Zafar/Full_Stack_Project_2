CREATE SCHEMA "velora";
--> statement-breakpoint
CREATE TYPE "velora"."member_role" AS ENUM('owner', 'manager', 'staff');--> statement-breakpoint
CREATE TYPE "velora"."member_status" AS ENUM('active', 'invited');--> statement-breakpoint
CREATE TYPE "velora"."salon_status" AS ENUM('draft', 'published', 'suspended');--> statement-breakpoint
CREATE TYPE "velora"."booking_status" AS ENUM('confirmed', 'completed', 'no_show', 'cancelled');--> statement-breakpoint
CREATE TYPE "velora"."cancelled_by" AS ENUM('customer', 'salon');--> statement-breakpoint
CREATE TYPE "velora"."waitlist_status" AS ENUM('waiting', 'notified', 'closed');--> statement-breakpoint
CREATE TYPE "velora"."outbox_status" AS ENUM('pending', 'processing', 'sent', 'dead');--> statement-breakpoint
CREATE TABLE "velora"."profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" varchar(254) NOT NULL,
	"full_name" varchar(120) NOT NULL,
	"phone" varchar(32),
	"avatar_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "velora"."salon_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salon_id" uuid NOT NULL,
	"user_id" uuid,
	"email" varchar(254) NOT NULL,
	"role" "velora"."member_role" NOT NULL,
	"status" "velora"."member_status" DEFAULT 'active' NOT NULL,
	"staff_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "velora"."favorites" (
	"customer_id" uuid NOT NULL,
	"salon_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "favorites_customer_id_salon_id_pk" PRIMARY KEY("customer_id","salon_id")
);
--> statement-breakpoint
CREATE TABLE "velora"."reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"salon_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"rating" smallint NOT NULL,
	"comment" text DEFAULT '' NOT NULL,
	"reply" text,
	"replied_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reviews_booking_id_unique" UNIQUE("booking_id"),
	CONSTRAINT "reviews_rating_chk" CHECK ("velora"."reviews"."rating" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "velora"."categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(60) NOT NULL,
	"name" varchar(80) NOT NULL,
	"description" varchar(240) DEFAULT '' NOT NULL,
	"icon" varchar(40) DEFAULT 'sparkles' NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "velora"."salon_hours" (
	"salon_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"opens_at" smallint NOT NULL,
	"closes_at" smallint NOT NULL,
	CONSTRAINT "salon_hours_salon_id_weekday_pk" PRIMARY KEY("salon_id","weekday"),
	CONSTRAINT "salon_hours_weekday_chk" CHECK ("velora"."salon_hours"."weekday" between 0 and 6),
	CONSTRAINT "salon_hours_range_chk" CHECK ("velora"."salon_hours"."opens_at" >= 0 and "velora"."salon_hours"."opens_at" < "velora"."salon_hours"."closes_at" and "velora"."salon_hours"."closes_at" <= 1440)
);
--> statement-breakpoint
CREATE TABLE "velora"."salons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(80) NOT NULL,
	"name" varchar(120) NOT NULL,
	"tagline" varchar(160) DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"phone" varchar(32) NOT NULL,
	"email" varchar(254) NOT NULL,
	"address_line" varchar(200) NOT NULL,
	"area" varchar(80) DEFAULT '' NOT NULL,
	"city" varchar(80) NOT NULL,
	"timezone" varchar(64) DEFAULT 'Asia/Karachi' NOT NULL,
	"currency" varchar(3) DEFAULT 'PKR' NOT NULL,
	"cover_image_url" text,
	"accent_color" varchar(7) DEFAULT '#6d28d9' NOT NULL,
	"status" "velora"."salon_status" DEFAULT 'draft' NOT NULL,
	"slot_interval_minutes" smallint DEFAULT 15 NOT NULL,
	"min_lead_minutes" integer DEFAULT 60 NOT NULL,
	"max_advance_days" smallint DEFAULT 60 NOT NULL,
	"cancellation_notice_hours" smallint DEFAULT 2 NOT NULL,
	"rating_average" numeric(3, 2) DEFAULT 0 NOT NULL,
	"rating_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "salons_slug_unique" UNIQUE("slug"),
	CONSTRAINT "salons_slot_interval_chk" CHECK ("velora"."salons"."slot_interval_minutes" in (5, 10, 15, 20, 30, 60)),
	CONSTRAINT "salons_lead_chk" CHECK ("velora"."salons"."min_lead_minutes" between 0 and 10080),
	CONSTRAINT "salons_advance_chk" CHECK ("velora"."salons"."max_advance_days" between 1 and 365),
	CONSTRAINT "salons_notice_chk" CHECK ("velora"."salons"."cancellation_notice_hours" between 0 and 168)
);
--> statement-breakpoint
CREATE TABLE "velora"."services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salon_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" varchar(600) DEFAULT '' NOT NULL,
	"duration_minutes" smallint NOT NULL,
	"buffer_minutes" smallint DEFAULT 0 NOT NULL,
	"price" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "services_salon_id_key" UNIQUE("salon_id","id"),
	CONSTRAINT "services_duration_chk" CHECK ("velora"."services"."duration_minutes" between 5 and 600 and "velora"."services"."duration_minutes" % 5 = 0),
	CONSTRAINT "services_buffer_chk" CHECK ("velora"."services"."buffer_minutes" between 0 and 120),
	CONSTRAINT "services_price_chk" CHECK ("velora"."services"."price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "velora"."staff" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salon_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"title" varchar(80) DEFAULT 'Stylist' NOT NULL,
	"email" varchar(254),
	"phone" varchar(32),
	"bio" varchar(600) DEFAULT '' NOT NULL,
	"color" varchar(7) DEFAULT '#8b5cf6' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_salon_id_key" UNIQUE("salon_id","id")
);
--> statement-breakpoint
CREATE TABLE "velora"."staff_services" (
	"salon_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	CONSTRAINT "staff_services_staff_id_service_id_pk" PRIMARY KEY("staff_id","service_id")
);
--> statement-breakpoint
CREATE TABLE "velora"."time_off" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salon_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"reason" varchar(200) DEFAULT '' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "time_off_range_chk" CHECK ("velora"."time_off"."ends_at" > "velora"."time_off"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "velora"."weekly_shifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salon_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"start_minute" smallint NOT NULL,
	"end_minute" smallint NOT NULL,
	CONSTRAINT "weekly_shifts_weekday_chk" CHECK ("velora"."weekly_shifts"."weekday" between 0 and 6),
	CONSTRAINT "weekly_shifts_range_chk" CHECK ("velora"."weekly_shifts"."start_minute" >= 0 and "velora"."weekly_shifts"."start_minute" < "velora"."weekly_shifts"."end_minute" and "velora"."weekly_shifts"."end_minute" <= 1440)
);
--> statement-breakpoint
CREATE TABLE "velora"."client_notes" (
	"salon_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "client_notes_salon_id_customer_id_pk" PRIMARY KEY("salon_id","customer_id")
);
--> statement-breakpoint
CREATE TABLE "velora"."booking_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"type" varchar(40) NOT NULL,
	"actor_id" uuid,
	"actor_role" varchar(20) NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "velora"."booking_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"salon_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"staff_requested" boolean DEFAULT false NOT NULL,
	"service_name" varchar(120) NOT NULL,
	"staff_name" varchar(120) NOT NULL,
	"duration_minutes" smallint NOT NULL,
	"price" integer NOT NULL,
	"position" smallint NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"blocked_until" timestamp with time zone NOT NULL,
	"blocks_time" boolean DEFAULT true NOT NULL,
	CONSTRAINT "booking_items_range_chk" CHECK ("velora"."booking_items"."starts_at" < "velora"."booking_items"."ends_at" and "velora"."booking_items"."ends_at" <= "velora"."booking_items"."blocked_until")
);
--> statement-breakpoint
CREATE TABLE "velora"."bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" varchar(12) NOT NULL,
	"salon_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"status" "velora"."booking_status" DEFAULT 'confirmed' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"total_price" integer NOT NULL,
	"currency" varchar(3) NOT NULL,
	"customer_note" varchar(500) DEFAULT '' NOT NULL,
	"cancelled_by" "velora"."cancelled_by",
	"cancellation_reason" varchar(300),
	"cancelled_at" timestamp with time zone,
	"reminder_queued_at" timestamp with time zone,
	"idempotency_key" varchar(64),
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_reference_unique" UNIQUE("reference"),
	CONSTRAINT "bookings_range_chk" CHECK ("velora"."bookings"."ends_at" > "velora"."bookings"."starts_at"),
	CONSTRAINT "bookings_cancel_chk" CHECK (("velora"."bookings"."status" = 'cancelled') = ("velora"."bookings"."cancelled_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "velora"."waitlist_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"salon_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"staff_id" uuid,
	"date" date NOT NULL,
	"status" "velora"."waitlist_status" DEFAULT 'waiting' NOT NULL,
	"notified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "velora"."notification_outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"topic" varchar(40) NOT NULL,
	"dedupe_key" varchar(120) NOT NULL,
	"recipient" varchar(254) NOT NULL,
	"subject" varchar(200) NOT NULL,
	"html" text NOT NULL,
	"text" text NOT NULL,
	"salon_id" uuid,
	"booking_id" uuid,
	"status" "velora"."outbox_status" DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"locked_at" timestamp with time zone,
	"last_error" varchar(500),
	"provider" varchar(20),
	"provider_message_id" varchar(120),
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_outbox_dedupe_key_unique" UNIQUE("dedupe_key")
);
--> statement-breakpoint
ALTER TABLE "velora"."salon_members" ADD CONSTRAINT "salon_members_salon_id_salons_id_fk" FOREIGN KEY ("salon_id") REFERENCES "velora"."salons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."salon_members" ADD CONSTRAINT "salon_members_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "velora"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."salon_members" ADD CONSTRAINT "salon_members_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "velora"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."favorites" ADD CONSTRAINT "favorites_customer_id_profiles_id_fk" FOREIGN KEY ("customer_id") REFERENCES "velora"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."favorites" ADD CONSTRAINT "favorites_salon_id_salons_id_fk" FOREIGN KEY ("salon_id") REFERENCES "velora"."salons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."reviews" ADD CONSTRAINT "reviews_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "velora"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."reviews" ADD CONSTRAINT "reviews_salon_id_salons_id_fk" FOREIGN KEY ("salon_id") REFERENCES "velora"."salons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."reviews" ADD CONSTRAINT "reviews_customer_id_profiles_id_fk" FOREIGN KEY ("customer_id") REFERENCES "velora"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."salon_hours" ADD CONSTRAINT "salon_hours_salon_id_salons_id_fk" FOREIGN KEY ("salon_id") REFERENCES "velora"."salons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."services" ADD CONSTRAINT "services_salon_id_salons_id_fk" FOREIGN KEY ("salon_id") REFERENCES "velora"."salons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."services" ADD CONSTRAINT "services_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "velora"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."staff" ADD CONSTRAINT "staff_salon_id_salons_id_fk" FOREIGN KEY ("salon_id") REFERENCES "velora"."salons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."staff_services" ADD CONSTRAINT "staff_services_staff_fk" FOREIGN KEY ("salon_id","staff_id") REFERENCES "velora"."staff"("salon_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."staff_services" ADD CONSTRAINT "staff_services_service_fk" FOREIGN KEY ("salon_id","service_id") REFERENCES "velora"."services"("salon_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."time_off" ADD CONSTRAINT "time_off_staff_fk" FOREIGN KEY ("salon_id","staff_id") REFERENCES "velora"."staff"("salon_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."weekly_shifts" ADD CONSTRAINT "weekly_shifts_staff_fk" FOREIGN KEY ("salon_id","staff_id") REFERENCES "velora"."staff"("salon_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."client_notes" ADD CONSTRAINT "client_notes_salon_id_salons_id_fk" FOREIGN KEY ("salon_id") REFERENCES "velora"."salons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."client_notes" ADD CONSTRAINT "client_notes_customer_id_profiles_id_fk" FOREIGN KEY ("customer_id") REFERENCES "velora"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."booking_events" ADD CONSTRAINT "booking_events_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "velora"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."booking_items" ADD CONSTRAINT "booking_items_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "velora"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."booking_items" ADD CONSTRAINT "booking_items_service_fk" FOREIGN KEY ("salon_id","service_id") REFERENCES "velora"."services"("salon_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."booking_items" ADD CONSTRAINT "booking_items_staff_fk" FOREIGN KEY ("salon_id","staff_id") REFERENCES "velora"."staff"("salon_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."bookings" ADD CONSTRAINT "bookings_salon_id_salons_id_fk" FOREIGN KEY ("salon_id") REFERENCES "velora"."salons"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."bookings" ADD CONSTRAINT "bookings_customer_id_profiles_id_fk" FOREIGN KEY ("customer_id") REFERENCES "velora"."profiles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."waitlist_entries" ADD CONSTRAINT "waitlist_entries_salon_id_salons_id_fk" FOREIGN KEY ("salon_id") REFERENCES "velora"."salons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."waitlist_entries" ADD CONSTRAINT "waitlist_entries_customer_id_profiles_id_fk" FOREIGN KEY ("customer_id") REFERENCES "velora"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "velora"."waitlist_entries" ADD CONSTRAINT "waitlist_service_fk" FOREIGN KEY ("salon_id","service_id") REFERENCES "velora"."services"("salon_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_email_key" ON "velora"."profiles" USING btree (lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX "salon_members_email_key" ON "velora"."salon_members" USING btree ("salon_id",lower("email"));--> statement-breakpoint
CREATE INDEX "salon_members_user_idx" ON "velora"."salon_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "reviews_salon_created_idx" ON "velora"."reviews" USING btree ("salon_id","created_at");--> statement-breakpoint
CREATE INDEX "salons_city_status_idx" ON "velora"."salons" USING btree ("city","status");--> statement-breakpoint
CREATE INDEX "services_salon_idx" ON "velora"."services" USING btree ("salon_id");--> statement-breakpoint
CREATE INDEX "staff_salon_idx" ON "velora"."staff" USING btree ("salon_id");--> statement-breakpoint
CREATE INDEX "staff_services_service_idx" ON "velora"."staff_services" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "time_off_staff_range_idx" ON "velora"."time_off" USING btree ("staff_id","starts_at","ends_at");--> statement-breakpoint
CREATE INDEX "weekly_shifts_staff_idx" ON "velora"."weekly_shifts" USING btree ("staff_id","weekday");--> statement-breakpoint
CREATE INDEX "booking_events_booking_idx" ON "velora"."booking_events" USING btree ("booking_id","created_at");--> statement-breakpoint
CREATE INDEX "booking_items_booking_idx" ON "velora"."booking_items" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "booking_items_staff_time_idx" ON "velora"."booking_items" USING btree ("staff_id","starts_at");--> statement-breakpoint
CREATE INDEX "bookings_salon_start_idx" ON "velora"."bookings" USING btree ("salon_id","starts_at");--> statement-breakpoint
CREATE INDEX "bookings_customer_start_idx" ON "velora"."bookings" USING btree ("customer_id","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "bookings_idempotency_key" ON "velora"."bookings" USING btree ("customer_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "waitlist_lookup_idx" ON "velora"."waitlist_entries" USING btree ("salon_id","date","status");--> statement-breakpoint
CREATE UNIQUE INDEX "waitlist_one_active_key" ON "velora"."waitlist_entries" USING btree ("customer_id","service_id","date") WHERE "velora"."waitlist_entries"."status" = 'waiting';--> statement-breakpoint
CREATE INDEX "outbox_due_idx" ON "velora"."notification_outbox" USING btree ("status","next_attempt_at");--> statement-breakpoint
CREATE INDEX "outbox_salon_idx" ON "velora"."notification_outbox" USING btree ("salon_id","created_at");