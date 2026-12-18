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

Copy your own credentials to a local .env (never commit that file). The application accepts DATABASE_URL for runtime, DIRECT_DATABASE_URL for migrations, SUPABASE_URL, SUPABASE_ANON_KEY (a publishable or legacy anon key), and CORS_ORIGINS (comma-separated origins). Disable demo mode by setting DEMO_MODE=false and NEXT_PUBLIC_DEMO_MODE=false or providing a real DATABASE_URL. You can also use the NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY aliases. Only the publishable/anon key and URL are forwarded into the browser; the database credentials stay server-only.

Runtime uses the transaction pooler connection (port 6543); migrations prefer the direct/session pooler URI (5432). Credentials containing reserved URI characters must be URL-encoded. Supabase connections use TLS certificate verification. If the database password was disclosed, rotate it in Supabase before running these commands.

If Node reports `SELF_SIGNED_CERT_IN_CHAIN`, download the server root certificate from Supabase Database Settings and save it as `prod-supabase.cer` next to package.json. Alternatively set `SUPABASE_CA_FILE` to its path in .env. Restart the API. Both runtime and migration connections keep TLS verification enabled.

SkillHarbor uses its own **skillharbor** database schema and **skillharbor_migrations** migration history instead of public tables. The initial migration creates only those namespaces and does not drop, rename or modify unrelated objects, including existing Nailora tables. If you previously ran the original local demo, the older public demo data remains untouched, and the new isolated schema is seeded independently. In real mode no fictional providers are seeded. Review the SQL before applying it and use an empty project if you want fully separate Auth accounts.

```bash
npm run db:check
npm run db:migrate
npm run db:check
npm run dev
```

Enable Google in Supabase Auth and configure the Google OAuth client; use the exact callback URL displayed by Supabase in the Google console. Add http://localhost:3000/account to Supabase Auth's redirect URL list. The first real login lets the user choose a role. Providers must create a listing in their dashboard. Do not include database credentials in NEXT_PUBLIC variables or expose the private skillharbor schema via the Data API.

## AI recommendations

Set ANTHROPIC_API_KEY on the server to optionally rerank the five highest scoring catalog results. ANTHROPIC_MODEL defaults to claude-haiku-5-5, which uses low effort, disabled thinking and a 400-output-token limit. Set ANTHROPIC_WORKSPACE_ID if your developer API key requires a workspace. No private messages or client identities are transmitted. The deterministic personalized matching engine works without credentials and clearly identifies the mode. It scores location, skill text, budget, average ratings and past provider views/requests.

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
