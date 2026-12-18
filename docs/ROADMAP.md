# Local marketplace test plan

## Implemented vertical slices

1. Public API, PostgreSQL-backed provider directory, profile search/filter/compare.
2. Customer/provider role authentication, local demo accounts and optional Google OAuth.
3. Request, quotation, accept, schedule/reschedule, simulated payment, complete/cancel.
4. Request-specific messaging and public verified reviews with owner response.
5. Provider profile, work schedule and dashboard.
6. Personalized recommendations with configurable Haiku ranking and deterministic fallback.

## Verification

Run npm test for the HTTP workflow tests against an isolated PGlite database. The test suite checks server-side ownership, forbidden actions, quotation, concurrency, message privacy, idempotent simulated payments, reviews, cancellation and rating aggregation. Run npm run typecheck and npm run build before merging. The local demo data is entirely fictional.

## Whiteboard prompt: overall architecture

Create a whiteboard-style full-stack viva diagram for SkillHarbor, an original digital marketplace for local service professionals. Show Next.js route wrapper and member frontend, API request with access token, NestJS controller, validation, auth guard, service, Drizzle and PostgreSQL. Explain the customer/provider roles, domain boundaries, relational ER diagram, exact request state transitions, booking concurrency, messaging privacy, simulated payment ledger and completed-request review validation. Draw a second diagram for deterministic recommendation score and optional Haiku reranking with constrained results. Include 10 viva questions and short answers. Clearly label local demo mode versus real Supabase/Google OAuth. Use docs/ARCHITECTURE.md as the project reference.
