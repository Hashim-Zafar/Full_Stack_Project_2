import { skillharbor } from '../../../shared/db/namespace';
import { uuid, varchar, text, integer, boolean, jsonb, timestamp, index, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from '../../../Bilal/backend/auth/schema';

export const providers = skillharbor.table('providers', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  category: varchar('category', { length: 70 }).notNull(),
  city: varchar('city', { length: 80 }).notNull(),
  bio: text('bio').notNull(),
  skills: jsonb('skills').$type<string[]>().notNull().default([]),
  rate: integer('rate').notNull(),
  experience: integer('experience').notNull().default(0),
  workingDays: jsonb('working_days').$type<number[]>().notNull().default([1,2,3,4,5,6]),
  startHour: integer('start_hour').notNull().default(9),
  endHour: integer('end_hour').notNull().default(17),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, t => [
  index('providers_search_idx').on(t.category, t.city, t.active),
  check('providers_rate_positive', sql`${t.rate} > 0`),
  check('providers_hours_valid', sql`${t.startHour} >= 0 and ${t.endHour} <= 24 and ${t.startHour} < ${t.endHour}`),
]);
