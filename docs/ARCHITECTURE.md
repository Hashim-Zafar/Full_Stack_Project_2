# Architecture and integration contracts (proposed)

## Scope

A customer discovers a salon, chooses one or more services and qualified staff, checks free start times, confirms a reservation, and receives a notification. A salon owner manages the catalog, staff and working schedules and can manage appointments. Both authenticated roles see their own data. A read-only assistant answers questions within the platform's published services.

MVP assumptions (review as a team): one physical location per salon, one time zone per salon, one salon per cart, services scheduled sequentially with an optional different staff member per service, 15-minute start-time grid, no payments, no overnight shifts, authenticated booking and cancellation. Time is stored as UTC timestamps; recurring shifts are local wall-clock intervals and date-specific leave is converted with the salon's IANA time zone. Use exact durations, not necessarily multiples of 15 minutes. Prices are integer minor currency units; the server reads current prices and stores snapshots.

## System diagram

```mermaid
flowchart TD
  Browser[Customer or salon owner] --> Next[Next.js App Router]
  Next --> Auth[Supabase Auth / Google OAuth]
  Next -->|REST JSON + bearer access token when required| Controllers[NestJS controllers]
  Controllers --> Validation[Zod validation and authorization guards]
  Validation --> Booking[Hashim: booking module]
  Validation --> Salon[Shahab: salon operations module]
  Validation --> Market[Bilal: marketplace and assistant modules]
  Booking --> DB[(Supabase PostgreSQL via Drizzle)]
  Salon --> DB
  Market --> DB
  Booking --> Email[Resend through transactional outbox]
  Market --> AI[Haiku API with allowlisted public context]
```

One deployable web application and one API, not three microservices. Route files under app/ render/import components in the corresponding member's frontend directory. Controllers delegate to injectable services. Services implement business rules and call database queries. Zod is the validation boundary, not a substitute for database constraints or authorization.

## Proposed database entities

| Owner | Tables | Responsibility |
| --- | --- | --- |
| Bilal | profiles, salon_memberships | Supabase user ID linkage, role per tenant |
| Shahab | salons, categories, services | Catalog, active state, duration, price, time zone |
| Shahab | staff, staff_services, weekly_shifts, time_off | Qualified workers, local weekly availability, exceptions |
| Hashim | bookings, booking_items | Header and ordered appointments with duration/price snapshots and status |
| Hashim | notification_outbox | Pending, sent or failed confirmation/cancellation messages with deduplication key |
| Bilal | favorites, reviews | Optional customer features, review tied to completed booking |

Each tenant-owned row is scoped by salon ID (directly or with enforced composite relationships). Booking items reference the booking, salon, service and staff and cannot point across salons. Booking references a customer profile. Staff records represent service providers; they do not automatically gain dashboard permission. Salon registration creates its owner membership in the same database transaction. A customer can also be an owner of a salon. Authentication verifies the identity; membership checks authorize access to each salon.

One common Drizzle schema entrypoint imports each owner's tables; one migration owner merges schema changes and applies them in order. Migrations and secrets are shared infrastructure, not separate databases. The frontend must never connect using database credentials. Disable public Data API access to internal business tables or restrict grants/RLS; privileged direct database connections must enforce access rules in NestJS and must not assume RLS protects them automatically.

## Suggested API contracts (not implemented)

All paths use /api. IDs are UUIDs; timestamps are ISO 8601 UTC, calendar dates are local YYYY-MM-DD. Zod validates request parameters, body and responses where useful. Sensitive routes derive the acting user from the verified access token. Public responses omit private data.

### Hashim — booking domain

- POST /availability/search: {salonId, date, items: [{serviceId, staffId}]}; returns possible start times and calculated ordered segments.
- POST /bookings: {salonId, startAt, items: [{serviceId, staffId}], idempotencyKey}; returns confirmed booking or 409 if unavailable.
- GET /me/bookings: customer's own upcoming/history, paginated.
- POST /bookings/:id/cancel: cancellation invoked by customer or authorized salon manager; optional reason.
- GET /salons/:salonId/bookings: tenant calendar, date range filter.
- PATCH /salons/:salonId/bookings/:id/status: confirm completion/no-show; limited allowed transitions.

### Shahab — salon operations

- POST /salons: authenticated registration, creates owner membership.
- GET /salons/:salonId/manage: dashboard profile and metrics; owner/manager only.
- PATCH /salons/:salonId: update salon details.
- CRUD /salons/:salonId/services and /salons/:salonId/staff; deactivate referenced records rather than deleting history.
- PUT /salons/:salonId/staff/:staffId/services: assign qualifications.
- PUT /salons/:salonId/staff/:staffId/shifts: replace weekly schedule.
- POST and DELETE /salons/:salonId/staff/:staffId/time-off: exceptions; protect existing appointments.
- GET /salons/:salonId/clients: tenant booking-derived client directory.

Shahab exposes a public catalog read interface containing only active salons, staff qualifications and services. Bilal's discovery queries use it. Hashim uses the staff/schedule/catalog data to calculate and verify appointments.

### Bilal — identity, discovery and assistant

- Google OAuth and callback handled by Supabase Auth and Next.js; no custom password handling.
- GET /me: profile and tenant memberships from verified identity.
- GET /marketplace/salons: public, paginated search/filter by city/category/name.
- GET /marketplace/salons/:id: public salon detail with active services and qualified staff (no private schedules/emails).
- GET/POST/DELETE /me/favorites: owned by current user (optional).
- POST /salons/:salonId/reviews: authenticated completed-booking owner; at most one per booking (optional).
- GET /marketplace/salons/:id/reviews: public published review list (optional).
- POST /assistant/chat: input limited to platform-supported questions. Read-only public knowledge retrieval, no personal information or database writes.

## Booking correctness

Availability takes the selected local day and ordered services, loads staff skills and active service durations, subtracts time-off blocks and active bookings from working intervals, and checks each candidate's entire sequential service plan. Model each interval as [start, end) so that an appointment ending at 10:00 does not conflict with another starting exactly at 10:00.

GET-style display availability is only a snapshot. During checkout lock the selected staff rows in deterministic ID order inside a transaction; recompute qualifications, availability and server prices, and insert all booking items or none. Staff schedule/time-off edits must follow the same lock protocol and reject conflicts with existing active appointments (ask a manager to cancel first). Test concurrent requests. Add a PostgreSQL exclusion constraint on active booking-item ranges per staff, with btree_gist enabled in a reviewed SQL migration; handle constraint violation as HTTP 409. Keep active state consistent with cancellation in the same transaction. The exclusion constraint is defense in depth, not a replacement for schedule validation.

Use a unique customer + idempotency key to avoid duplicate submissions. Within the same booking/cancellation transaction write outbox events for both recipients. A worker sends Resend emails after commit, retries transient failures, and records status; avoid mailing on rolled-back transactions. Submission is successful even if mail is temporarily unavailable.

## Security and AI guardrails

- Verify Supabase-issued JWTs server-side using the trusted project and SDK; never trust decoded, unverified claims.
- On every private operation, derive user ID from the verified identity and check tenant membership or booking ownership.
- Use separate read/write DTO schemas; use limits and pagination. Return 401 for no authentication, 403/404 for forbidden access, 400 for invalid data, and 409 for time conflicts.
- Treat chatbot text and any retrieved catalog text as untrusted. Constrain intent to navigation, published service descriptions, public salon discovery and booking-process FAQs; reject unrelated input before generation. Rate-limit and cap tokens. Pass only minimal public catalog facts. Use strict output validation and a safe fallback; prompts alone do not guarantee scope. No chat-driven bookings/cancellations, access to private records, free-form SQL or arbitrary tool calls. Test prompt injection and verify recommendations against actual catalog records.
- Keep Resend and Anthropic keys on the server. Confirm current supported model ID, quotas and verified sender domain before integration.

## References

- Fresha feature overview: https://www.fresha.com/for-business/features
- Supabase Auth: https://supabase.com/docs/guides/auth
- Supabase token verification: https://supabase.com/docs/reference/javascript/auth-getclaims
- PostgreSQL range exclusion constraints: https://www.postgresql.org/docs/current/rangetypes.html
