# Velora — multi-tenant salon booking platform

A Fresha-style SaaS built for the Full Stack Web Development lab (Air University).
Customers discover salons, spas and barbers and book multi-service appointments with live availability.
Salons register themselves, publish a service menu, manage their team's shifts and leave, run a calendar,
and get analytics. Everything is isolated per salon (multi-tenancy) and protected by role-based access.

| | |
|---|---|
| **Frontend** | Next.js 16 (App Router, React 19), Tailwind CSS 4 |
| **Backend** | NestJS 11 modular monolith, REST, Zod validation |
| **Database** | PostgreSQL (Supabase) via Drizzle ORM; embedded PGlite for demo/tests |
| **Auth** | Google OAuth through Supabase Auth (JWT verified with JWKS), demo personas |
| **Email** | Resend, through a transactional outbox with retries |
| **AI** | Claude Haiku assistant with five layers of guardrails |

## Run it (no accounts needed)

```bash
npm ci
cp .env.example .env
npm run dev
```

- Web: http://localhost:3000 — click **Sign in** and pick a demo persona
  (customer Ayesha, salon owner Sana, or stylist Hira).
- API: http://127.0.0.1:3001/api/health

Demo mode runs a real PostgreSQL engine (PGlite) in-process with the same migrations as Supabase, seeded
with 8 fictional salons in 4 cities. Data persists in `.demo-db/`; delete that folder to reset.

## Checks

```bash
npm run typecheck   # frontend + backend TypeScript
npm test            # 10 unit tests + 7 end-to-end API tests (incl. a concurrent double-booking race)
npm run build       # production builds of API and web
```

## Feature map

**Customers:** search with category / city / rating / sort filters · salon pages with menu, team, hours and
verified reviews · multi-service cart (up to 6) · choose a professional per service or "any" · live time slots
across 14 days · booking confirmation + reminder emails · cancel and reschedule within the salon's notice
window · waitlist for full days · verified reviews · favourites · AI assistant.

**Salons:** self-service registration (draft → launch checklist → publish) · dynamic services under platform
categories · team with specialisations, weekly shifts and split shifts · leave and blocked time ·
day calendar per professional · complete / no-show / reschedule / emergency cancel (client emailed) ·
client directory with history and private notes · analytics (revenue, utilisation, top services,
no-show and cancellation rates) · review replies · team logins with owner / manager / staff roles ·
email delivery log · booking policy (slot interval, minimum notice, booking window, cancellation notice).

## Engineering highlights (for the viva)

1. **Double booking is impossible, not just unlikely.** Three layers: availability re-checked inside the
   transaction → per-professional PostgreSQL advisory locks (taken in sorted order, so no deadlocks) →
   an `EXCLUDE USING gist` constraint on `(staff_id, tstzrange(starts_at, blocked_until))`.
   The e2e test fires two simultaneous bookings for the same slot and asserts exactly one 201 and one 409.
2. **Availability engine** is a pure function (constraint satisfaction with backtracking DFS) that chains
   several services back to back, honours specialisations, shifts, leave, clean-up buffers and requested
   professionals, and load-balances "any professional". Unit-tested without a database.
3. **Transactional outbox** for email: notifications are inserted in the same transaction as the booking
   change, then a worker delivers them with `FOR UPDATE SKIP LOCKED`, exponential backoff and Resend
   idempotency keys. No email for a rolled-back booking, no lost email when Resend is down.
4. **Multi-tenancy enforced in three places:** `SalonAccessGuard` on every `/manage/salons/:salonId/*`
   route, `salon_id` scoping in every query, and composite foreign keys such as
   `(salon_id, staff_id) → staff(salon_id, id)` so the database itself rejects cross-salon links.
5. **Idempotent checkout:** each checkout sends an `idempotencyKey`; a retried "Confirm" returns the same booking.
6. **AI guardrails:** input limits + rate limit → prompt-injection screen → Haiku scope classifier with a
   strict JSON schema → read-only tools over public data only → output screen (canary leak detection,
   link allow-list). Falls back to a rule-based assistant without an API key.
7. **Time zones done properly:** schedules are local wall-clock minutes in the salon's IANA zone, bookings are
   UTC instants, conversion handles daylight saving (tested with Europe/London).

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/VIVA_WHITEBOARDS.md](docs/VIVA_WHITEBOARDS.md).

## Team ownership

| Member | Module | Backend | Frontend |
|---|---|---|---|
| **Hashim** | Booking engine | `Hashim/backend` — availability engine, booking lifecycle, waitlist, outbox, reminders | booking flow, time picker, my bookings, booking detail, salon calendar, appointments, email log |
| **Shahab** | Salon management | `Shahab/backend` — onboarding/publishing, services, team, shifts, leave, clients, analytics | business pages, registration wizard, dashboard shell, overview, services, team & hours, time off, clients, settings |
| **Bilal** | Identity & customer experience | `Bilal/backend` — Google/demo auth, tenant role guards, memberships, marketplace search, reviews, favourites, AI assistant | session, login, account, home, search, salon page, favourites, review dialog, chatbot, dashboard reviews & team access |

`app/` only contains thin route files; `shared/` holds infrastructure used by everyone (DB connection,
migrations, seed, time-zone helpers, UI kit, API client). Each member's README lists their files, endpoints
and viva prompts.

## Real mode: Supabase, Google and Resend

1. Create a Supabase project. In `.env` set `DEMO_MODE=false`, `NEXT_PUBLIC_DEMO_MODE=false`,
   `DATABASE_URL` (pooler, port 6543), `DIRECT_DATABASE_URL` (port 5432), `SUPABASE_URL` and
   `SUPABASE_ANON_KEY` (publishable key).
2. `npm run db:check && npm run db:migrate`. Tables live in the `velora` schema, so the old Nailora
   and SkillHarbor tables are untouched. Platform categories are inserted automatically on API start.
3. Supabase → Authentication → Providers → Google: add your Google OAuth client. Add
   `http://localhost:3000/login` to the redirect URL allow-list.
4. Optional: `RESEND_API_KEY` + `EMAIL_FROM` (verify a domain in Resend to email anyone),
   `ANTHROPIC_API_KEY` for the Claude assistant.
5. First Google sign-in creates the profile. Go to **For business → Register** to create a salon.

If Node reports `SELF_SIGNED_CERT_IN_CHAIN`, download the Supabase root certificate and save it as
`prod-supabase.cer` next to `package.json` (or set `SUPABASE_CA_FILE`).
