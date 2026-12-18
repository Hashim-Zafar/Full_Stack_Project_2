# Implementation sequence and viva workflow

## Phase 1: foundation
- [x] One repository, three member folders, shared application entrypoints.
- [x] Next.js and NestJS startup and health check.
- [ ] Agree domain boundaries, MVP assumptions, and API contracts.

## Phase 2: data and identity
- [ ] All members agree schema, foreign keys and ownership.
- [ ] Configure shared Drizzle connection/migrations and Supabase project locally.
- [ ] Bilal: Google OAuth, server verification, profile and membership guard.
- [ ] Shahab: salon registration and owner role, catalog, staff and seed schedule.
- [ ] Hashim: bookings schema and availability unit tests with seeded data.
- [ ] Each owner documents the request-to-database flow.

## Phase 3: vertical slices
- [ ] Shahab: complete manage salon -> services -> staff qualifications -> weekly shifts -> leave.
- [ ] Bilal: complete login -> search -> salon details (public catalog).
- [ ] Hashim: complete cart -> availability -> checkout with double-booking prevention.
- [ ] Integrate and test using one shared demo salon and two separate customer accounts.

## Phase 4: booking lifecycle and polish
- [ ] Hashim: appointment history, calendar, status updates, cancellation from both sides, outbox/Resend.
- [ ] Bilal: platform-only chatbot, tests for prompt injection, reviews and favorites only if core flows are stable.
- [ ] Shahab: tenant dashboard metrics and client directory.
- [ ] Integration tests: tenant isolation, concurrent bookings, schedule edits, cancellations, email failure, validation.
- [ ] Original responsive UI and demonstration seed data.

## Stretch only after reliable MVP
- Appointment reminders, reschedule, waitlist, reviews/favorites if not in MVP.
- Exclude payments, POS, payroll, inventory, subscription billing, multi-location, group bookings and advanced analytics from the lab scope.

## Shared workflow

Use a branch per feature; use the member folder for feature code and coordinate shared entrypoint/schema edits. Each PR includes what was built, what API changed, database migrations if any, test evidence and a short explanation suitable for viva. Integrate incrementally. Never share production credentials in the repo.

## Claude whiteboard prompt — system architecture

Act as a patient full-stack architecture tutor preparing three students for a viva. Create a whiteboard-style diagram and concise notes for an original multi-tenant salon marketplace: one Next.js frontend, one NestJS REST API, Drizzle/Supabase PostgreSQL, Supabase Auth with Google OAuth, Zod, Resend and a read-only Haiku assistant. Draw request flow from browser to route/component to controller to guard/validation to injected service to Drizzle/DB and back. Explain authentication vs authorization, multi-tenancy, why controllers should not contain business logic, and why the frontend must not query privileged data directly. Show feature ownership: Hashim (booking engine), Shahab (salon operations), Bilal (identity/discovery/assistant). Label proposed design separately from implemented code. Include five viva questions with short answers and common pitfalls. Use the repository architecture file as your source of truth and flag assumptions.
