-- Defense in depth against double booking.
-- The booking service already checks availability inside a locked transaction;
-- this constraint guarantees correctness even if two transactions race or a
-- future code path forgets the check: PostgreSQL itself rejects any two
-- blocking items for the same professional whose time ranges overlap.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "velora"."booking_items"
  ADD CONSTRAINT "booking_items_no_overlap"
  EXCLUDE USING gist (
    "staff_id" WITH =,
    tstzrange("starts_at", "blocked_until", '[)') WITH &&
  ) WHERE ("blocks_time");
--> statement-breakpoint
-- Time off and time ranges are searched by range overlap.
CREATE INDEX IF NOT EXISTS "time_off_range_gist_idx" ON "velora"."time_off" USING gist ("staff_id", tstzrange("starts_at", "ends_at", '[)'));
