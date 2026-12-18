import { uuid, jsonb, text, date, timestamp, integer, index } from 'drizzle-orm/pg-core';
import { bloom } from '../../shared/db/namespace';
import type { Segment } from '../../shared/model';
import { salons } from '../../Shahab/backend/schema';
import { users } from '../../Bilal/backend/auth/schema';
export const bookings = bloom.table(
  'bookings',
  {
    id: uuid().primaryKey().defaultRandom(),
    salon: uuid()
      .notNull()
      .references(() => salons.id),
    customer: uuid()
      .notNull()
      .references(() => users.id),
    name: text().notNull(),
    email: text().notNull(),
    date: date().notNull(),
    segments: jsonb().$type<Segment[]>().notNull(),
    status: text({ enum: ['confirmed', 'cancelled', 'completed'] })
      .notNull()
      .default('confirmed'),
    reason: text(),
  },
  (t) => [index('day').on(t.salon, t.date), index('client').on(t.customer)],
);
export type Booking = typeof bookings.$inferSelect;
export const mail = bloom.table('mail', {
  id: uuid().primaryKey().defaultRandom(),
  recipient: text().notNull(),
  subject: text().notNull(),
  body: text().notNull(),
  attempts: integer().notNull().default(0),
  due: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
