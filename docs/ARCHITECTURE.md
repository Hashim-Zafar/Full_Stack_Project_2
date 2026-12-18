# SkillHarbor architecture

## System boundaries

```mermaid
flowchart TD
  C[Customer or provider] --> W[Next.js App Router]
  W --> A[Supabase Auth / Google OAuth]
  W -->|REST JSON and bearer token| N[NestJS controllers]
  N --> V[AuthGuard and Zod]
  V --> H[Hashim: request engine]
  V --> S[Shahab: provider marketplace]
  V --> B[Bilal: identity and engagement]
  H --> D[(PostgreSQL via Drizzle)]
  S --> D
  B --> D
  B --> L[Optional Haiku reranking]
```

One Next.js application and one NestJS modular monolith. Root app/ contains thin route wrappers, each importing the corresponding member UI. Members own their database definitions. shared/db/schema.ts re-exports all tables for Drizzle migration generation. Tables and enums live in the skillharbor PostgreSQL schema; migration history lives in skillharbor_migrations, separate from any existing public tables or other applications.

## Database ERD

```mermaid
erDiagram
  USERS ||--o| PROVIDERS : owns
  USERS ||--o{ SERVICE_REQUESTS : customer
  PROVIDERS ||--o{ SERVICE_REQUESTS : receives
  SERVICE_REQUESTS ||--o| SIMULATED_PAYMENTS : records
  SERVICE_REQUESTS ||--o{ MESSAGES : contains
  USERS ||--o{ MESSAGES : sends
  SERVICE_REQUESTS ||--o| REVIEWS : earns
  PROVIDERS ||--o{ REVIEWS : receives
  USERS ||--o{ PROVIDER_INTERESTS : views
  PROVIDERS ||--o{ PROVIDER_INTERESTS : viewed
```

Roles are customer/provider; a provider account owns one editable profile; only activated profiles are visible. Requests link customer and provider, and store quote amount, duration, actual appointment times and lifecycle status. Quote revisions are permitted until acceptance. Payments are simulation-only, one ledger record per request. Ratings are aggregated from completed-service reviews. A review is unique per completed request and can be replied to by the assigned provider.

## Request state machine

```mermaid
stateDiagram-v2
  [*] --> requested: customer submits
  requested --> quoted: provider sets price and duration
  quoted --> quoted: provider revises
  quoted --> accepted: customer accepts
  accepted --> scheduled: customer selects valid slot
  scheduled --> scheduled: customer reschedules
  scheduled --> completed: provider completes after simulated payment
  requested --> cancelled
  quoted --> cancelled
  accepted --> cancelled
  scheduled --> cancelled: simulated refund if paid
  completed --> [*]
  cancelled --> [*]
```

Appointments use Pakistan Standard Time for weekly working hours and UTC instants in PostgreSQL. Start candidates advance by 30 minutes; durations 30–480 minutes are in 30-minute increments. Intervals are half-open. Booking transactions lock the request, provider row and customer row, re-evaluate availability and reject unavailable slots. Provider schedule edits hold the same provider lock and refuse changes while future appointments exist. All writes go through the owned NestJS modules. Completed and cancelled requests no longer occupy future slots; the lab demo permits the provider to mark a scheduled paid job complete without waiting for its start time. A production version should enforce actual service completion rules. For broader time zones add IANA zone per provider.

## API surface

All paths begin /api.

| Owner | Method and path | Purpose |
| --- | --- | --- |
| Bilal | POST /auth/demo; GET /auth/me; POST /auth/profile | Local demo session, verified identity, onboarding |
| Shahab | GET /providers; GET /providers/categories; GET /providers/:id | Public catalog and filters |
| Shahab | GET /providers/me; PUT /providers/me; GET /providers/me/stats | Provider profile and dashboard |
| Hashim | GET /requests; POST /requests; GET /requests/:id | Owned request list/detail, customer creates request |
| Hashim | POST /requests/:id/quote; POST /requests/:id/accept | Provider quote and customer acceptance |
| Hashim | GET /requests/:id/availability; POST /requests/:id/schedule | Valid availability and scheduling |
| Hashim | POST /requests/:id/pay; POST /requests/:id/complete; POST /requests/:id/cancel | Simulate payment, service completion, cancellation/refund |
| Bilal | GET/POST /requests/:id/messages | Participant-only persisted message thread |
| Bilal | GET /providers/:id/reviews; POST /requests/:id/review; POST /reviews/:id/reply | Completed-service reviews and provider response |
| Bilal | POST /providers/:id/view; POST /recommendations | Record authenticated customer interest and personalized recommendations |

## Security

- Supabase verifies OAuth-issued access tokens with getUser(token) before requests enter protected business workflows.
- Customer/provider profile role and resource ownership are checked in the backend; user ID is derived from the token, not request input.
- The production database is only accessed by NestJS using a server-only database URL. RLS is enabled with no public business-table policies; direct anon/authenticated access is revoked.
- Zod handles server-side validation. Query values are parameterized through Drizzle. Unique constraints protect payment and review duplication.
- Demo tokens are signed with an ephemeral secret and allowed only in local non-production PGlite mode. They authenticate fixed fictional accounts, not real accounts.
- No real payment provider, bank details, payment card fields, or fund movement.
- AI receives structured preferences and public catalog metadata only; its result must contain exactly the supplied IDs; invalid or failed output falls back to deterministic matching. Rate limiting is per process and user; a production deployment should use global rate limiting.
- Messages are request-participant scoped. Frontend polls every four seconds rather than WebSockets. HTTPS, abuse moderation and broader production operational controls are deployment work.
