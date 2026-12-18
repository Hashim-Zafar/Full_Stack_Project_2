import { pgSchema } from 'drizzle-orm/pg-core';

/**
 * Every Velora table and enum lives in its own PostgreSQL schema so the
 * project can share a Supabase database with other projects (for example
 * the earlier Nailora tables in `public`) without any name collisions.
 */
export const velora = pgSchema('velora');
export const MIGRATIONS_SCHEMA = 'velora_migrations';
