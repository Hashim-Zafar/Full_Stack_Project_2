import { Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as localDrizzle } from 'drizzle-orm/pglite';
import { migrate as localMigrate } from 'drizzle-orm/pglite/migrator';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import postgres from 'postgres';
import { resolve } from 'node:path';
import * as schema from './schema';
import { seedDemo } from './seed';
import { MIGRATIONS_SCHEMA } from './namespace';

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
export const DB = Symbol('DB');
export const demoEnabled = () => process.env.DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production' && !process.env.DATABASE_URL;
const migrationOptions = { migrationsFolder: resolve('drizzle'), migrationsSchema: MIGRATIONS_SCHEMA, migrationsTable: '__drizzle_migrations' };
function connection(url: string, max = 10) {
  const host = new URL(url).hostname;
  const supabase = host.endsWith('.supabase.com') || host.endsWith('.supabase.co');
  return postgres(url, { prepare: false, max, connect_timeout: 10, ...(supabase ? { ssl: 'verify-full' as const } : {}) });
}
@Injectable()
class Connection implements OnApplicationShutdown {
  db!: Database;
  private close?: () => Promise<unknown>;
  async init() {
    if (process.env.DATABASE_URL) {
      // Migrations need a direct/session connection, not a transaction pooler.
      if (process.env.RUN_MIGRATIONS === 'true') {
        const migrationUrl = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
        if (new URL(migrationUrl).port === '6543') throw new Error('Use DIRECT_DATABASE_URL (direct/session pooler) for migrations.');
        const migrationClient = connection(migrationUrl, 1);
        try { await migrate(drizzle(migrationClient, { schema }), migrationOptions); }
        finally { await migrationClient.end(); }
      }
      const client = connection(process.env.DATABASE_URL);
      const database = drizzle(client, { schema });
      this.close = () => client.end();
      this.db = database as unknown as Database;
    } else {
      if (!demoEnabled()) throw new Error('Set DATABASE_URL, or enable DEMO_MODE=true in a development environment.');
      const client = new PGlite(process.env.DEMO_DB_PATH || 'memory://');
      const database = localDrizzle(client, { schema });
      this.close = () => client.close();
      await localMigrate(database, migrationOptions);
      this.db = database as unknown as Database;
      await seedDemo(this.db);
    }
    return this;
  }
  async onApplicationShutdown() { await this.close?.(); }
}
@Global()
@Module({
  providers: [
    { provide: Connection, useFactory: async () => new Connection().init() },
    { provide: DB, useFactory: (connection: Connection) => connection.db, inject: [Connection] },
  ], exports: [DB],
})
export class DatabaseModule {}
export const InjectDb = () => Inject(DB);
