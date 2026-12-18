# Bloom architecture

Next.js renders a client-side app under one route. A shared session provider manages the Supabase browser client. NestJS verifies bearer tokens, reads the profile and checks ownership on the server. Zod validates JSON before Drizzle queries PostgreSQL. Supabase Auth and PostgreSQL have separate responsibilities. No browser has database credentials.

## Request paths

Every path below starts with /api. Public endpoints include health, salon discovery, slot preview and local help. Demo login only works with the embedded development database.

| Path | Method | Access and purpose |
| --- | --- | --- |
| /auth/demo | POST | Local signed development token |
| /auth/me, /auth/profile | GET, POST respectively | Verified identity and first role creation |
| /salons | GET | Public menus, specialist skills, ratings and reviews |
| /studio, /studio/:id | GET and POST on collection, PUT on item | Owned salon details, publishing and versioned updates |
| /appointments/slots | POST | Public preview of sequential services |
| /appointments/move-slots | POST | Customer preview excluding their original booking |
| /appointments | GET, POST | Personal history, new booking or move with an existing visit ID |
| /appointments/:id/status | POST | Participant cancellation or owner completion |
| /favorites, /favorites/:id | GET on collection, POST and DELETE on item | Private saved salons |
| /reviews/:id, /reviews/:id/reply | POST | Completed booking customer and salon owner respectively |
| /help, /assistant | POST | Public local help and authenticated optional ranking |

## Data model

The bloom schema has six tables. RLS is enabled without public policies. The API uses the private database owner connection and enforces authorization. Keep bloom outside the exposed Data API schemas.

- users maps an auth UUID to a name and a single role. A provider can own many salons. A customer can have many bookings.
- salons stores a version UUID and validated JSONB containing a menu and team. Each specialist has categories, seven weekday shifts starting on Sunday, and dated absences. The entire catalog changes in one transaction. Whole-row updates simplify consistency but serialize writes within a salon.
- bookings references a customer and salon. The segments JSONB stores names, prices, categories, specialist IDs and minute boundaries as booked. Later catalog edits leave history intact. The API checks nested IDs because JSONB does not provide foreign keys for them.
- reviews uses the booking ID as the primary key. favorites uses the customer and salon IDs together. mail stores pending outbound email and retry state.

## Booking walkthrough

If the first service runs 10:00–10:45 and the next runs 10:45–11:45, the second technician may finish another visit at 10:45. A break beginning at 11:30 blocks the combination. Intervals overlap when each starts before the other ends. A confirmed or completed segment blocks the same worker. Cancellation releases that time.

A preview never reserves a slot. Confirmation takes a salon row lock, reads reservations again, validates the catalog version and reconstructs all segments. A conflicting write returns HTTP 409. Moving an upcoming appointment excludes only the authenticated customer's own original row and updates it in the same transaction. The new price follows the current menu. Failed moves retain the original booking. Owner catalog edits use the same salon lock and check existing reservations against new schedules.

A confirmed visit can be cancelled before its end by either party with a reason. The owner can mark it completed after the end. Completed and cancelled states are terminal. The server queues two confirmation or reschedule emails and one cancellation email to the other participant. Network calls happen after commit. A database rollback also rolls back the email inserts.

## Assistant boundary

An anchored parser recognises a small set of help topics and supported service searches. The server filters by category, city and budget. Haiku only receives candidate IDs, categories, duration, price and optional numeric budget. Returned IDs must be a permutation of the selected candidates. The UI displays local text from the catalog. The assistant has no booking, email or account tools. Missing credentials, timeouts and invalid responses fall back to a price sort. A process-local request cap limits provider calls.
