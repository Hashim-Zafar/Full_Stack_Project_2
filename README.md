# Salon Booking Platform — Full Stack Project 2

An original multi-tenant salon marketplace and appointment management platform inspired by Fresha's functionality, built for our full-stack lab.

## Phase 1 status

The initial foundation includes a Next.js App Router frontend, a NestJS API, three separately owned feature folders, a Zod-validated API startup configuration and a frontend-to-backend health check. The salon, authentication, booking and AI features are **planned, not implemented yet**.

## Getting started

Requirements: Node.js 24 LTS recommended, npm, Git.

```bash
npm ci
cp .env.example .env
npm run dev
```

- Frontend: http://localhost:3000
- API health: http://127.0.0.1:3001/api/health
- Running the starter does not need Supabase, Resend or Anthropic credentials.

```bash
npm run typecheck
npm run build
```

## Team ownership

| Member | End-to-end domain |
| --- | --- |
| Hashim | Availability, booking lifecycle, customer cart and checkout, appointment calendar, cancellations, notification reliability |
| Shahab | Salon onboarding, service catalog, staff skills, shifts and leave, business dashboard and client directory |
| Bilal | Google OAuth and authorization, customer discovery, search and filters, reviews/favorites, constrained chatbot |

Every member owns their respective frontend components, backend modules, input/output contracts, schema definitions and tests. The root Next.js app and NestJS entrypoint integrate the feature modules; neither is a separate full-stack application.

## Layout

```text
app/           Next.js route entry points and shared layout
server/        NestJS bootstrap, root module, health endpoint
Hashim/        Booking and scheduling engine (frontend + backend)
Shahab/        Salon operations (frontend + backend)
Bilal/         Identity, discovery, and assistant (frontend + backend)
shared/        Cross-cutting infrastructure, not business logic
docs/          Architecture, integration contracts and development sequence
```

Read [the architecture](docs/ARCHITECTURE.md), [the delivery roadmap](docs/ROADMAP.md), [Hashim's plan](Hashim/README.md), [Shahab's plan](Shahab/README.md), and [Bilal's plan](Bilal/README.md) before implementing.

## Key rules

- Use one Supabase PostgreSQL database accessed only by the backend via Drizzle for business data.
- Use Supabase Auth for Google OAuth and verify access tokens in NestJS.
- Do not commit .env, connection strings, or API keys. Use .env.example.
- Keep all booking time decisions server-side. Never assume a displayed free slot is still free at checkout.
- Never trust a provided salon ID, price, staff ID, or user ID without server-side validation and access checks.
- Work on feature branches and merge via pull requests. Avoid unrelated members' folders; shared files require coordination.
- This is not a pixel-for-pixel Fresha reproduction; use original design, text and assets.
