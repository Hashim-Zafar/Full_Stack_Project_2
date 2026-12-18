# Hashim — Booking engine

You own everything that turns a customer's cart into a confirmed appointment and keeps it correct
afterwards: availability, the booking lifecycle, concurrency control, the waitlist and all email
notifications.

## Backend (`Hashim/backend`)

- `availability/availability.engine.ts`: **the core algorithm.** A pure function: constraint satisfaction
  with backtracking DFS. No database, fully unit-tested.
- `availability/availability.service.ts`: loads shifts, leave and existing bookings (through Shahab's
  `SalonDirectory`), converts local times to UTC and feeds the engine. Multi-day search uses one query.
- `bookings/booking.schema.ts`: tables `bookings`, `booking_items`, `booking_events`, `waitlist_entries`.
- `bookings/bookings.service.ts`: create (locks → re-check → insert → outbox), cancel (customer/salon),
  reschedule, complete, no-show, calendar, salon list, reminders.
- `bookings/booking.dto.ts`: Zod schemas for every request.
- `bookings/booking-snapshot.ts`: loads a booking with salon, customer and items; booking references.
- `waitlist/waitlist.service.ts`: join/leave; re-checks availability and emails when time frees up.
- `notifications/outbox.schema.ts`, `outbox.service.ts`: transactional outbox and the delivery worker.
- `notifications/email.transport.ts`: Resend (or console in demo mode).
- `notifications/email.templates.ts`: HTML + text emails, everything escaped.
- `notifications/notification.jobs.ts`: `@Interval` delivery and `@Cron` reminder job.
- `booking.controller.ts`: `/availability`, `/bookings`, `/me/bookings`, `/waitlist`, `/manage/salons/:id/calendar|bookings|notifications`.
- `booking-engine.module.ts`: Nest module wiring.
- Migration `drizzle/0001_booking_guards.sql`: the `EXCLUDE USING gist` double-booking constraint.

## Frontend (`Hashim/frontend`)

- `booking/booking-flow.tsx`: 4-step checkout (services → professionals → time → confirm), cart in URL, idempotency key.
- `booking/time-picker.tsx`: 14-day availability strip + time grid + "join waitlist".
- `booking/booking-detail-page.tsx`: confirmation page and audit timeline.
- `booking/my-bookings-page.tsx`: upcoming/past, cancel, reschedule, review, waitlist.
- `booking/reschedule-dialog.tsx`: shared by customer and salon.
- `salon/calendar-page.tsx`: day view per professional with shifts, leave, buffers, "now" line.
- `salon/appointment-drawer.tsx`: complete / no-show / reschedule / emergency cancel.
- `salon/appointments-page.tsx`: filterable list.
- `salon/notifications-page.tsx`: email outbox log with previews.

## What to be able to explain

1. Why the engine needs backtracking (test: "backtracking: picks a different professional…").
2. Half-open intervals `[start, end)` and why back-to-back bookings don't overlap.
3. The three layers against double booking: advisory locks in sorted order, re-check in transaction, exclusion constraint.
4. Why emails go through an outbox instead of calling Resend in the request.
5. `FOR UPDATE SKIP LOCKED`, exponential backoff, idempotency keys.
6. The state machine and who may trigger each transition.

Whiteboard prompts: `docs/VIVA_WHITEBOARDS.md` #03, #04, #05.
