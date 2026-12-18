# Bloom · Salon booking lab

A Pakistan-focused salon marketplace built with Next.js, NestJS, Drizzle, PostgreSQL, Supabase Auth and Zod. Customers compare salons, save favourites, combine treatments, book specialists and review completed visits. Owners publish salons and manage service menus, working hours, leave, clients and appointments.

## Start a local demonstration

Use Node 22.12+ and npm. Run from the repository root.

```sh
npm ci
npm run demo
```

Open [localhost:3000](http://localhost:3000) after Nest finishes starting. The API listens at [127.0.0.1:3001/api/health](http://127.0.0.1:3001/api/health). The demo command isolates local configuration, uses in-memory PGlite, seeds six fictional salons and discards changes when the API stops. It does not send email or spend AI credits. For persistent local data copy .env.example to .env in a fresh checkout and run npm run dev.

1. Sign in as a customer. Choose a salon, select two treatments, choose qualified staff, and confirm a time. Open My visits and reschedule.
2. Sign out and sign in as salon owner. Select the same salon. Check Bookings and Clients. Under Manage salon, try adding leave across the reserved slot. The API rejects this edit.
3. Cancel the appointment with a reason. Save the leave again. Return as a customer and check that the affected time is unavailable. Try saving a salon or asking “Find hair in Islamabad under 3000”.
4. The owner can mark a visit complete after its scheduled end. The customer can then post a review and the owner can reply. Seeded historical visits already have a review.

## Hosted database and OAuth

Keep local credentials private. Rotate any password or key that has been shared. Keep the previous project's .env if it exists and edit it in place. Use .env.example as a template. Restart both servers after configuration changes.

- Set DEMO_MODE and NEXT_PUBLIC_DEMO_MODE to false. Use one Supabase project for all connection strings, URL and public key. Set DATABASE_URL to the transaction pooler (6543) and DIRECT_DATABASE_URL to the session pooler or direct connection (5432). URL-encode special password characters. Use the database password. For a pooler use the username displayed by Supabase including the project reference.
- Configure SUPABASE_URL and SUPABASE_ANON_KEY with a publishable or legacy anon key. Enable Google in Supabase Auth, configure the Google client and secret in Supabase, and add the callback URL shown there to Google. Allow http://localhost:3000/ in Supabase redirect URLs. The first login asks for a name and a permanent customer or owner role. Use separate accounts to test both roles.
- For a certificate chain error save your project's Supabase database root CA as prod-supabase.cer in the repository root or set SUPABASE_CA_FILE. Keep verification enabled. PostgreSQL 28P01 means authentication failed. Check the credentials and project reference on both URLs.
- Configure RESEND_API_KEY and RESEND_FROM_EMAIL using a verified sender. The salon inbox is the owner's verified account email. A missing key leaves messages queued. Start one API worker for the lab. Failed deliveries retry with backoff and a stable idempotency key. Inspect bloom.mail for rows with attempts >= 10.
- Optionally set ANTHROPIC_API_KEY, ANTHROPIC_MODEL and ANTHROPIC_WORKSPACE_ID. Signed-in users with multiple matching services can use Haiku ranking. Guest and demo answers use local rules. The strict grammar supports booking, cancellation, payment, review, registration and category queries with optional city and budget. Unsupported wording may be rejected.
- Set NEXT_PUBLIC_API_URL and CORS_ORIGINS for deployments. The API binds to loopback for local use and can sit behind a reverse proxy. Public variables are embedded during the web build.

```sh
npm run db:check
npm run db:migrate
npm run db:check
npm run dev
```

The first check may report missing tables. Migrations create bloom and bloom_migrations independently of existing SkillHarbor data. A hosted database starts empty. Register a salon as an owner before testing customer discovery.

## Team and viva

| Member | End-to-end responsibility |
| --- | --- |
| [Hashim](Hashim/README.md) | Multi-treatment cart, scheduling, rescheduling, appointment history and email outbox |
| [Ahmed Shahab](Shahab/README.md) | Salon registration, service menu, workforce, leave, client history and owner reporting |
| [Bilal Nasir](Bilal/README.md) | Identity, discovery, favourites, verified reviews and restricted assistant |

[Whiteboard prompts](docs/WHITEBOARD.md) · [Architecture and APIs](docs/ARCHITECTURE.md)

## Verification and limits

Run npm test for API integration, scheduling boundaries, configuration and mocked external services. Run npm run typecheck and npm run build for both applications. Run npm run db:generate after changing Drizzle definitions and review the SQL, including RLS, before migration.

One cart covers one salon with up to ten sequential treatments, starts every 15 minutes and a 90-day horizon. Hours use Pakistan time. Each specialist has one shift per weekday plus dated breaks or full days off. Customers pay at the salon. The lab does not process cards. Directory filtering and owner history use in-memory lists suited to class-sized datasets. Before a public launch add pagination, distributed rate limits, delivery monitoring, backups and live-provider acceptance testing.
