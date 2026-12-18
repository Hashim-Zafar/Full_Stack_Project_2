import { sql } from 'drizzle-orm';
import { check, index, primaryKey, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id, instant } from '../../../shared/db/columns';
import { velora } from '../../../shared/db/namespace';
import { bookings } from '../../../Hashim/backend/bookings/booking.schema';
import { salons } from '../../../Shahab/backend/salons/salon.schema';
import { profiles } from '../identity/identity.schema';

/** Verified reviews: one per completed booking, so only real customers can review. */
export const reviews = velora.table(
  'reviews',
  {
    id: id(),
    bookingId: uuid('booking_id').notNull().unique().references(() => bookings.id, { onDelete: 'cascade' }),
    salonId: uuid('salon_id').notNull().references(() => salons.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    rating: smallint('rating').notNull(),
    comment: text('comment').notNull().default(''),
    reply: text('reply'),
    repliedAt: instant('replied_at'),
    createdAt: createdAt(),
  },
  (t) => [
    index('reviews_salon_created_idx').on(t.salonId, t.createdAt),
    check('reviews_rating_chk', sql`${t.rating} between 1 and 5`),
  ],
);

export const favorites = velora.table(
  'favorites',
  {
    customerId: uuid('customer_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    salonId: uuid('salon_id').notNull().references(() => salons.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.customerId, t.salonId] })],
);
