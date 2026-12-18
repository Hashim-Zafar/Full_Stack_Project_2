# SkillHarbor — Digital Marketplace for Local Service Providers

A full-stack university lab project connecting customers with independent local professionals. Browse electricians, tutors, photographers, designers, mechanics and home-repair providers; compare profiles, request service quotations, schedule appointments, exchange messages, submit reviews and simulate payments.

## Run the complete demo

Node.js 24 LTS recommended. No external API key or database account is required in demo mode.

```bash
npm ci
cp .env.example .env
npm run dev
```

- Web: http://localhost:3000
- API: http://127.0.0.1:3001/api
- Health: http://127.0.0.1:3001/api/health
- Accounts are fictional. On **Sign in**, select Customer or Provider. The provider demo is Adeel Khan (electrician). The embedded PostgreSQL engine PGlite applies the same migrations as the Supabase PostgreSQL deployment. Data persists in .demo-db; restarting the API invalidates old demo tokens (sign in again).

### Demonstration sequence

1. Sign in as Customer; explore providers, filter, compare and request recommendations.
2. Open Adeel Khan's profile and request a quotation with a title, details and budget.
3. Switch to Provider from Account. Open Jobs and send a quote with duration and price. Exchange messages.
4. Switch to Customer, accept the quotation, choose a weekday and an available time, confirm the appointment and simulate payment.
5. Switch to Provider and mark the job completed. Switch back to Customer to review it.
6. Review appears on the public profile and affects aggregate rating. The provider may reply. For cancellation, start another service request; cancelling a paid booking records a simulated refund.
7. Provider dashboard shows jobs, schedule settings and simulated income. No real funds or payment details are collected.

## Connect Supabase and Google sign-in

Create a fresh Supabase project. Use its PostgreSQL connection URL for DATABASE_URL (a session pooler or direct connection that is reachable from your environment); keep it private. Fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, disable DEMO_MODE and NEXT_PUBLIC_DEMO_MODE, and set the Google provider in Supabase Auth. Configure Google OAuth redirect in the Google console using the callback URL displayed by Supabase; allow the app's http://localhost:3000/account redirect URL in Supabase Auth for development.

Run `npm run db:migrate` once against the new project. Do not point the migration at a previous salon project or a production database without review. Keep Data API access to internal tables disabled/restricted; the application uses only its NestJS API for business records. Migrations enable RLS and revoke direct anon/authenticated access. Use the application DB owner connection server-side. Never expose credentials in Next.js public variables.

```bash
npm run dev
```

With real Google login, users choose customer/provider role at first sign-in (fixed for the account); providers create their own listing. Production does not enable demo sessions or seed demo providers. Set NEXT_PUBLIC_* values before building the web.

## AI recommendations

Set ANTHROPIC_API_KEY and ANTHROPIC_MODEL (an available Haiku model ID) on the server to optionally rerank the five highest scoring catalog results. No private messages or client identities are transmitted. The deterministic personalized matching engine works without credentials and clearly identifies the mode. It scores location, skill text, budget, average ratings and past provider views/requests.

## Team ownership

- **Hashim:** service request lifecycle, quotations, mutually exclusive booking, cancellation/rescheduling, simulated payment and corresponding UI.
- **Shahab:** provider profiles, working schedules, directory filters, comparison, provider dashboard and corresponding UI.
- **Bilal:** Supabase/Google authentication, identity/role guards, messaging, verified reviews and AI recommendations, with account and engagement UI.
- Shared: one NestJS API, one Next.js application, one Drizzle schema/migration set and common infrastructure.

See [Architecture](docs/ARCHITECTURE.md), [Demo and testing](docs/ROADMAP.md), and the individual member READMEs for responsibilities and Claude whiteboard prompts.

## Checks

```bash
npm run typecheck
npm run build
npm test
```

Tests exercise the local PostgreSQL engine and actual NestJS HTTP endpoints. Real Supabase, Google's OAuth configuration, and optional Haiku call require your own credentials and are not covered by the local test suite.
