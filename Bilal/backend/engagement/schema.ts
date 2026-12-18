import { uuid, integer, text, primaryKey } from 'drizzle-orm/pg-core';
import { bloom } from '../../../shared/db/namespace';
import { bookings } from '../../../Hashim/backend/schema';
import { salons } from '../../../Shahab/backend/schema';
import { users } from '../auth/schema';
export const reviews = bloom.table('reviews', {
  booking: uuid()
    .primaryKey()
    .references(() => bookings.id),
  stars: integer().notNull(),
  comment: text().notNull(),
  reply: text(),
});
export const favorites = bloom.table(
  'favorites',
  {
    customer: uuid()
      .notNull()
      .references(() => users.id),
    salon: uuid()
      .notNull()
      .references(() => salons.id),
  },
  (t) => [primaryKey({ columns: [t.customer, t.salon] })],
);
