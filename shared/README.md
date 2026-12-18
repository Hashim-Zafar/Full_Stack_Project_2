# Shared infrastructure

One PostgreSQL database and isolated skillharbor schema/migration history: shared/db/schema.ts exports the domain-owned tables. shared/db/database.ts selects a Supabase-compatible postgres-js connection or development-only embedded PGlite. shared/db/seed.ts inserts fictional profiles only into the latter. Shared frontend types, REST client, UI primitives and Zod request parser avoid copy-paste. Feature business logic stays in each member's folder.
