# Velora architecture

## 1. System overview

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| W[Next.js app<br/>App Router · React 19]
  W -->|Google OAuth PKCE| SA[Supabase Auth]
  W -->|REST JSON + Bearer JWT| API[NestJS API<br/>modular monolith]
  API -->|verify JWT via JWKS| SA
  API -->|Drizzle ORM| PG[(PostgreSQL<br/>schema velora)]
  API -->|outbox worker| R[Resend email]
  API -->|guarded tool calls| C[Claude Haiku]
```

One deployable frontend, one deployable API, one database. Inside the API the code is split into four
modules with clear owners and one-way dependencies:

```mermaid
flowchart TD
  ID[IdentityModule · Bilal<br/>auth, guards, memberships] 
  CX[CustomerExperienceModule · Bilal<br/>marketplace, reviews, favourites, AI]
  SM[SalonManagementModule · Shahab<br/>salons, services, team, shifts, leave, clients, analytics]
  BE[BookingEngineModule · Hashim<br/>availability, bookings, waitlist, notifications]
  CX --> ID
  SM --> ID
  BE --> ID
  BE -->|SalonDirectory contract| SM
```

**Module rule (single writer):** a module may *read* another module's tables for reporting, but only the
owning module *writes* them. The booking engine reads salons, services, staff and schedules exclusively
through `SalonDirectory`, Shahab's public contract.

## 2. Request lifecycle

```
Browser → Next.js page (client component)
  → fetch /api/... with Authorization: Bearer <token>
    → RequestIdMiddleware   (X-Request-Id, timing log)
    → ThrottlerGuard        (rate limit)
    → AuthGuard             (who are you? JWT / demo token → profile)
    → SalonAccessGuard      (are you owner/manager/staff of :salonId?)
    → ZodPipe               (validate + coerce body/query/params)
    → Controller → Service  (business rules, transaction)
    → Drizzle → PostgreSQL  (constraints = last line of defence)
  ← JSON, or ApiExceptionFilter maps errors (23P01 → 409 "slot just taken", 23505 → 409, …)
```

## 3. Data model

```mermaid
erDiagram
  profiles ||--o{ salon_members : "has role in"
  salons ||--o{ salon_members : "has team logins"
  salons ||--o{ salon_hours : opens
  categories ||--o{ services : classifies
  salons ||--o{ services : offers
  salons ||--o{ staff : employs
  staff ||--o{ staff_services : "can perform"
  services ||--o{ staff_services : "performed by"
  staff ||--o{ weekly_shifts : works
  staff ||--o{ time_off : "is away"
  profiles ||--o{ bookings : makes
  salons ||--o{ bookings : receives
  bookings ||--|{ booking_items : contains
  staff ||--o{ booking_items : performs
  bookings ||--o{ booking_events : "audit trail"
  bookings ||--o| reviews : "verified by"
  profiles ||--o{ favorites : saves
  profiles ||--o{ waitlist_entries : waits
  salons ||--o{ client_notes : keeps
```

Key constraints:

- `booking_items_no_overlap` — `EXCLUDE USING gist (staff_id WITH =, tstzrange(starts_at, blocked_until) WITH &&) WHERE blocks_time`.
- Composite tenant keys — `staff_services`, `weekly_shifts`, `time_off`, `booking_items` reference
  `(salon_id, staff_id)` and `(salon_id, service_id)`, so a row can never mix two salons.
- `reviews.booking_id UNIQUE` — one verified review per visit.
- `bookings (customer_id, idempotency_key) UNIQUE` — safe retries.
- `notification_outbox.dedupe_key UNIQUE` — the same email is never queued twice.
- CHECK constraints for ranges (ratings 1–5, durations multiple of 5, shift start < end, …).

Times: shifts and opening hours are *minutes after local midnight* in the salon's IANA time zone.
Bookings and leave are UTC `timestamptz`. `shared/time/zoned-time.ts` converts between them.

## 4. Booking lifecycle

```mermaid
stateDiagram-v2
  [*] --> confirmed: customer books (availability re-checked under lock)
  confirmed --> confirmed: reschedule (customer within notice window, or salon)
  confirmed --> cancelled: customer (within notice) / salon (reason required, client emailed)
  confirmed --> completed: salon marks completed
  confirmed --> no_show: salon, after start time
  completed --> [*]: client may leave one verified review
  cancelled --> [*]: freed time triggers waitlist check
  no_show --> [*]
```

Every transition = one transaction that updates the booking, writes a `booking_events` row, and inserts
outbox emails.

## 5. Availability algorithm

Input: cart items (service, duration, buffer, qualified professionals, optional requested professional),
per-professional shifts, leave and existing bookings for the day, slot interval, minimum notice.

```
for each candidate start t (every slotInterval minutes from local midnight):
    if t < now + minimumNotice: skip
    assign(item 0, cursor = t)

assign(i, cursor):
    if i == number of items: success
    for professional p in candidates(i)          # requested one only, else least-busy first
        service = [cursor, cursor + duration)
        blocked = [cursor, cursor + duration + buffer)
        if service fits inside one of p's shifts
           and blocked overlaps none of p's bookings / leave / earlier items in this cart:
              if assign(i + 1, cursor + duration): success
    fail  → caller backtracks and tries its next professional
```

Complexity: slots × (professionals ^ items) in the worst case, but items ≤ 6 and pruning makes it fast;
the multi-day date strip queries the database once for the whole range.

## 6. Concurrency control for bookings

1. `pg_advisory_xact_lock` on every candidate professional, in sorted order (deadlock-free).
2. Re-run availability *inside* the locked transaction (authoritative check).
3. Insert; the exclusion constraint rejects any overlap that slipped through (mapped to HTTP 409).
4. Leave creation takes the same per-professional lock, so leave and bookings cannot race either.

## 7. Notifications

`OutboxService.enqueue(tx, …)` inside the business transaction → `NotificationJobs.deliverOutbox` every 5 s
claims ≤ 20 due rows with `FOR UPDATE SKIP LOCKED` → `EmailTransport` (Resend, or console in demo) →
`sent`, or retry after 1, 2, 4, 8, 16 min, then `dead`. A row stuck in `processing` for 5 minutes is
reclaimed. Reminders: a cron every 10 min queues reminders for bookings starting in 23–25 h.
Topics: `booking.confirmed`, `booking.new`, `booking.cancelled.*`, `booking.rescheduled.*`,
`booking.reminder`, `waitlist.opening`.

## 8. Security

- Authentication: Supabase access tokens verified with `auth.getClaims()` (JWKS signature check);
  demo tokens are HMAC-SHA256 signed and only accepted when demo mode is on.
- Authorization: role hierarchy owner > manager > staff per salon; staff linked to a professional can only
  change their own appointments.
- Validation: every input goes through a Zod schema; unknown shapes are rejected with 400.
- Helmet security headers, CORS allow-list, global rate limit (stricter on booking and chat).
- Privacy: public reviews show first name + initial; the AI only has read-only tools over public data.
- Open-redirect protection on the login `next` parameter; email HTML is escaped; previews render in a
  sandboxed iframe.

## 9. API surface (all under `/api`)

**Bilal — identity & customer experience**
- `POST /auth/demo` · `GET /auth/me` · `PATCH /auth/me`
- `GET|POST /manage/salons/:salonId/members` · `PATCH|DELETE /manage/salons/:salonId/members/:memberId`
- `GET /marketplace/salons` (q, category, city, minRating, sort, page) · `GET /marketplace/salons/:slug`
- `GET /marketplace/salons/:slug/reviews` · `GET /marketplace/categories` · `GET /marketplace/cities`
- `POST /bookings/:id/review` · `GET /manage/salons/:salonId/reviews` · `POST /manage/salons/:salonId/reviews/:reviewId/reply`
- `GET /me/favorites` · `PUT|DELETE /me/favorites/:salonId` · `POST /assistant/chat`

**Shahab — salon management**
- `GET /categories` · `GET|POST /manage/salons`
- `GET|PATCH /manage/salons/:salonId` · `PUT …/hours` · `GET …/launch-checklist` · `POST …/publish|unpublish`
- `GET|POST …/services` · `PATCH|DELETE …/services/:serviceId`
- `GET|POST …/staff` · `PATCH|DELETE …/staff/:staffId` · `PUT …/staff/:staffId/services` · `PUT …/staff/:staffId/shifts`
- `GET|POST …/time-off` · `DELETE …/time-off/:id`
- `GET …/clients` · `GET …/clients/:customerId` · `PUT …/clients/:customerId/notes` · `GET …/analytics?days=`

**Hashim — booking engine**
- `POST /availability` · `POST /availability/days`
- `POST /bookings` · `GET /me/bookings?scope=` · `GET /bookings/:id` · `POST /bookings/:id/cancel|reschedule`
- `POST /waitlist` · `GET /me/waitlist` · `DELETE /waitlist/:id`
- `GET /manage/salons/:salonId/calendar?date=` · `GET …/bookings?from&to&status&staffId`
- `POST …/bookings/:id/cancel|reschedule|complete|no-show` · `GET …/notifications` · `GET …/notifications/:id/preview`

## 10. Testing

- `tests/unit.test.cjs` — availability engine (shifts, buffers, leave, chaining, backtracking, load balancing,
  notice), half-open intervals, time zones incl. DST, AI guardrails.
- `tests/api.test.cjs` — boots the real Nest app on in-memory PostgreSQL and runs: auth, marketplace filters,
  tenant isolation and roles, full lifecycle (register → publish → concurrent double-booking race →
  idempotent retry → waitlist → cancel → outbox delivery → salon reschedule → emergency cancel → complete →
  review → reply → clients → analytics → audit trail), notice-window enforcement, assistant guardrails.
