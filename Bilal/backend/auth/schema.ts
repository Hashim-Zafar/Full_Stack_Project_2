import { skillharbor } from '../../../shared/db/namespace';
import { uuid, varchar, timestamp } from 'drizzle-orm/pg-core';

export const userRole = skillharbor.enum('user_role', ['customer', 'provider']);
export const users = skillharbor.table('users', {
  id: uuid('id').primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  role: userRole('role').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
