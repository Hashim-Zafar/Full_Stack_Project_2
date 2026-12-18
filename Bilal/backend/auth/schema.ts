import { bloom } from '../../../shared/db/namespace';
import { uuid, varchar, timestamp } from 'drizzle-orm/pg-core';

export const userRole = bloom.enum('user_role', ['customer', 'provider']);
export const users = bloom.table('users', {
  id: uuid('id').primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  role: userRole('role').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
