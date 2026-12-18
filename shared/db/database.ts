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
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
export const DB = Symbol('DB');
export const demoEnabled = () => process.env.DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production' && !process.env.DATABASE_URL;
@Injectable()
class Connection implements OnApplicationShutdown {
  db!: Database;
  private close?: () => Promise<unknown>;
  async init() {
    if (process.env.DATABASE_URL) {
      const client = postgres(process.env.DATABASE_URL, { prepare: false, max: 10 });
      const database = drizzle(client, { schema });
      this.close = () => client.end();
      if (process.env.RUN_MIGRATIONS === 'true') await migrate(database, { migrationsFolder: resolve('drizzle') });
      this.db = database as unknown as Database;
    } else {
      if (!demoEnabled()) throw new Error('Set DATABASE_URL, or enable DEMO_MODE=true in a development environment.');
      const client = new PGlite(process.env.DEMO_DB_PATH || 'memory://');
      const database = localDrizzle(client, { schema });
      this.close = () => client.close();
      await localMigrate(database, { migrationsFolder: resolve('drizzle') });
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
