# Hashim — Booking engine

## Owns
- Frontend: multi-service cart, technician selection, available date/time picker, booking confirmation, My bookings, salon appointment calendar and cancel/status actions.
- Backend: availability calculation, booking creation, lifecycle, booking permissions, concurrency, email outbox and Resend notifications.
- Schema: bookings, booking_items, notification_outbox.
- Tests: overlap boundaries, full-day/partial leave, consecutive services, wrong staff skills, stale slots, duplicate requests, concurrent requests, cancellation permissions, notification retries.

Routes: /booking, /my-bookings, /dashboard/[salonId]/calendar. Implement page components here; root app/ files only wire routes. See docs/ARCHITECTURE.md for APIs.

Dependencies: Shahab's catalog/skills/schedules, Bilal's verified identity and membership guard. A calendar uses Hashim's booking endpoints; Shahab owns navigation and salon operations. Hashim owns the entire cancellation and email flow regardless of who initiates cancellation.

## Claude viva/whiteboard prompt

Explain my proposed booking engine step by step as a full-stack tutor. Use a concrete salon with staff working 09:00–17:00, a 12:00–13:00 leave, a 10:00–10:30 existing appointment, and a 45-minute service followed by a 30-minute service. Draw a timeline of candidate starts and explain half-open intervals, worker qualification checks and ordered multi-service availability. Trace the frontend cart through Zod request validation, NestJS controller, injected availability service, Drizzle queries and JSON response. Then trace POST /bookings: transaction, sorted staff locks, revalidation, overlap constraint, all-or-nothing booking items, idempotency key, outbox, Resend and cancellation. Explain why a free slot displayed earlier is not proof of availability now. Distinguish planned features from implemented files. Include ten viva questions and short answers, plus a testing checklist.
