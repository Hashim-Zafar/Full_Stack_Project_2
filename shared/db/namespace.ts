import { pgSchema } from 'drizzle-orm/pg-core';

// Isolate the application's tables and enums from other projects in the database.
export const bloom = pgSchema('bloom');
export const MIGRATIONS_SCHEMA = 'bloom_migrations';
