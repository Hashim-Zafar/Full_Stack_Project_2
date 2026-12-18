import { pgSchema } from 'drizzle-orm/pg-core';

// Isolate the application's tables and enums from other projects in the database.
export const skillharbor = pgSchema('skillharbor');
export const MIGRATIONS_SCHEMA = 'skillharbor_migrations';
