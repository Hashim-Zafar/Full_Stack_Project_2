import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';
import { MIGRATIONS_SCHEMA } from './shared/db/namespace';

const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL || 'postgres://localhost/marketplace';
if (process.argv.includes('migrate') && (!process.env.DIRECT_DATABASE_URL && !process.env.DATABASE_URL || new URL(url).port === '6543')) {
  throw new Error('For migrations, set DIRECT_DATABASE_URL to a direct/session connection (not port 6543).');
}
const remote = new URL(url).hostname.endsWith('.supabase.com') || new URL(url).hostname.endsWith('.supabase.co');
export default defineConfig({
  schema: './shared/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  migrations: { schema: MIGRATIONS_SCHEMA, table: '__drizzle_migrations' },
  dbCredentials: { url, ...(remote ? { ssl: 'verify-full' as const } : {}) },
});
