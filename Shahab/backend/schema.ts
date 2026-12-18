import { uuid, jsonb, text } from 'drizzle-orm/pg-core';
import { bloom } from '../../shared/db/namespace';
import type { Catalog } from '../../shared/model';
import { users } from '../../Bilal/backend/auth/schema';
export const salons = bloom.table('salons', {
  id: uuid().primaryKey().defaultRandom(),
  owner: uuid()
    .references(() => users.id)
    .notNull(),
  email: text().notNull(),
  data: jsonb().$type<Catalog>().notNull(),
  version: uuid().defaultRandom().notNull(),
});
