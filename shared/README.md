# Shared infrastructure

Code every member uses. Feature logic never lives here.

- `db/database.ts`: picks Supabase PostgreSQL (postgres-js) or embedded PGlite (demo/tests), runs migrations, `@InjectDb()`.
- `db/schema.ts`: re-exports every member's tables for Drizzle.
- `db/namespace.ts`, `db/columns.ts`: the `velora` schema and common column builders.
- `db/seed.ts`: platform categories (always) and fictional demo marketplace (demo mode only).
- `db/tls.ts`: verified TLS for Supabase connections.
- `http/zod.pipe.ts`: Zod validation pipe.
- `http/database-errors.filter.ts`: maps PostgreSQL constraint errors to HTTP 4xx.
- `http/request-id.middleware.ts`: request IDs and access logs.
- `time/zoned-time.ts`, `time/intervals.ts`: time-zone conversion and half-open interval maths.
- `frontend/`: UI kit, API client, `useApi` hook, formatting, response types, site header/footer.
