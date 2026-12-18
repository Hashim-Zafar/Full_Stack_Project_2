import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { type Database, InjectDb } from '../../../shared/db/database';
import { bookings } from '../../../Hashim/backend/bookings/booking.schema';
import { salons, services } from '../../../Shahab/backend/salons/salon.schema';
import { profiles } from '../identity/identity.schema';
import type { AuthUser, SalonAccess } from '../identity/identity.types';
import { favorites, reviews } from './engagement.schema';

const REVIEW_WINDOW_DAYS = 60;

/** Verified reviews, salon replies and customer favourites. */
@Injectable()
export class EngagementService {
  constructor(@InjectDb() private readonly db: Database) {}

  /**
   * A review is "verified" because it must point at a COMPLETED booking that
   * belongs to the reviewer. The unique booking_id column means one review per
   * visit. The salon's average is updated atomically in the same transaction.
   */
  async review(user: AuthUser, bookingId: string, input: { rating: number; comment: string }) {
    return this.db.transaction(async (tx) => {
      const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for('update');
      if (!booking || booking.customerId !== user.id) throw new NotFoundException('Booking not found.');
      if (booking.status !== 'completed') throw new ConflictException('You can review a visit once it has been completed.');
      if (Date.now() - booking.startsAt.getTime() > REVIEW_WINDOW_DAYS * 86_400_000) {
        throw new ConflictException(`Reviews can be left up to ${REVIEW_WINDOW_DAYS} days after a visit.`);
      }
      const [row] = await tx
        .insert(reviews)
        .values({ bookingId, salonId: booking.salonId, customerId: user.id, rating: input.rating, comment: input.comment })
        .onConflictDoNothing({ target: reviews.bookingId })
        .returning();
      if (!row) throw new ConflictException('You have already reviewed this visit.');
      await tx
        .update(salons)
        .set({
          ratingAverage: sql`round(((${salons.ratingAverage} * ${salons.ratingCount}) + ${input.rating})::numeric / (${salons.ratingCount} + 1), 2)`,
          ratingCount: sql`${salons.ratingCount} + 1`,
        })
        .where(eq(salons.id, booking.salonId));
      return row;
    });
  }

  salonReviews(salonId: string) {
    return this.db
      .select({
        id: reviews.id, rating: reviews.rating, comment: reviews.comment, reply: reviews.reply, repliedAt: reviews.repliedAt, createdAt: reviews.createdAt,
        bookingId: reviews.bookingId, reference: bookings.reference, customerName: profiles.fullName,
      })
      .from(reviews)
      .innerJoin(profiles, eq(profiles.id, reviews.customerId))
      .innerJoin(bookings, eq(bookings.id, reviews.bookingId))
      .where(eq(reviews.salonId, salonId))
      .orderBy(desc(reviews.createdAt))
      .limit(200);
  }

  async reply(access: SalonAccess, reviewId: string, reply: string) {
    const [row] = await this.db
      .update(reviews)
      .set({ reply, repliedAt: new Date() })
      .where(and(eq(reviews.id, reviewId), eq(reviews.salonId, access.salonId)))
      .returning();
    if (!row) throw new NotFoundException('Review not found.');
    return row;
  }

  // ------------------------------------------------------------- favourites

  listFavorites(user: AuthUser) {
    return this.db
      .select({
        id: salons.id, slug: salons.slug, name: salons.name, tagline: salons.tagline, city: salons.city, area: salons.area,
        accentColor: salons.accentColor, ratingAverage: salons.ratingAverage, ratingCount: salons.ratingCount, currency: salons.currency,
        minPrice: sql<number>`(select min(s.price) from ${services} s where s.salon_id = ${salons.id} and s.is_active)`,
        savedAt: favorites.createdAt,
      })
      .from(favorites)
      .innerJoin(salons, eq(salons.id, favorites.salonId))
      .where(and(eq(favorites.customerId, user.id), eq(salons.status, 'published')))
      .orderBy(desc(favorites.createdAt));
  }

  async addFavorite(user: AuthUser, salonId: string) {
    const [salon] = await this.db.select({ id: salons.id }).from(salons).where(and(eq(salons.id, salonId), eq(salons.status, 'published')));
    if (!salon) throw new NotFoundException('Salon not found.');
    await this.db.insert(favorites).values({ customerId: user.id, salonId }).onConflictDoNothing();
    return { salonId, isFavorite: true };
  }

  async removeFavorite(user: AuthUser, salonId: string) {
    await this.db.delete(favorites).where(and(eq(favorites.customerId, user.id), eq(favorites.salonId, salonId)));
    return { salonId, isFavorite: false };
  }
}
