import { Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { type Database, InjectDb } from '../../../shared/db/database';
import { profiles } from '../../../Bilal/backend/identity/identity.schema';
import { reviews } from '../../../Bilal/backend/engagement/engagement.schema';
import { bookingItems, bookings } from '../../../Hashim/backend/bookings/booking.schema';
import { clientNotes } from './client.schema';

/**
 * Client directory. A salon's clients are derived from its bookings, so the
 * list is always accurate and no separate "add client" step is needed.
 */
@Injectable()
export class ClientsService {
  constructor(@InjectDb() private readonly db: Database) {}

  async list(salonId: string, search?: string) {
    const term = search?.trim() ? `%${search.trim().replace(/[%_]/g, '')}%` : null;
    return this.db
      .select({
        customerId: profiles.id,
        fullName: profiles.fullName,
        email: profiles.email,
        phone: profiles.phone,
        visits: sql<number>`count(*) filter (where ${bookings.status} <> 'cancelled')::int`,
        completed: sql<number>`count(*) filter (where ${bookings.status} = 'completed')::int`,
        noShows: sql<number>`count(*) filter (where ${bookings.status} = 'no_show')::int`,
        cancellations: sql<number>`count(*) filter (where ${bookings.status} = 'cancelled')::int`,
        totalSpent: sql<number>`coalesce(sum(${bookings.totalPrice}) filter (where ${bookings.status} = 'completed'), 0)::int`,
        lastVisit: sql<string | null>`max(${bookings.startsAt}) filter (where ${bookings.status} = 'completed')`,
        nextVisit: sql<string | null>`min(${bookings.startsAt}) filter (where ${bookings.status} = 'confirmed' and ${bookings.startsAt} > now())`,
        firstSeen: sql<string>`min(${bookings.createdAt})`,
      })
      .from(bookings)
      .innerJoin(profiles, eq(profiles.id, bookings.customerId))
      .where(and(eq(bookings.salonId, salonId), term ? sql`(${profiles.fullName} ilike ${term} or ${profiles.email} ilike ${term} or ${profiles.phone} ilike ${term})` : undefined))
      .groupBy(profiles.id)
      .orderBy(desc(sql`max(${bookings.startsAt})`))
      .limit(500);
  }

  async detail(salonId: string, customerId: string) {
    const [summary] = (await this.list(salonId)).filter((c) => c.customerId === customerId);
    if (!summary) throw new NotFoundException('This person has no bookings at your salon.');
    const [history, note, clientReviews] = await Promise.all([
      this.db
        .select({
          id: bookings.id, reference: bookings.reference, status: bookings.status, startsAt: bookings.startsAt, totalPrice: bookings.totalPrice,
          services: sql<string>`string_agg(${bookingItems.serviceName} || ' · ' || ${bookingItems.staffName}, ', ' order by ${bookingItems.position})`,
        })
        .from(bookings)
        .innerJoin(bookingItems, eq(bookingItems.bookingId, bookings.id))
        .where(and(eq(bookings.salonId, salonId), eq(bookings.customerId, customerId)))
        .groupBy(bookings.id)
        .orderBy(desc(bookings.startsAt)),
      this.db.select().from(clientNotes).where(and(eq(clientNotes.salonId, salonId), eq(clientNotes.customerId, customerId))),
      this.db
        .select({ rating: reviews.rating, comment: reviews.comment, createdAt: reviews.createdAt })
        .from(reviews)
        .where(and(eq(reviews.salonId, salonId), eq(reviews.customerId, customerId)))
        .orderBy(asc(reviews.createdAt)),
    ]);
    return { ...summary, notes: note[0]?.notes ?? '', history, reviews: clientReviews };
  }

  async saveNotes(salonId: string, customerId: string, notes: string) {
    await this.detail(salonId, customerId); // only clients of this salon
    const [row] = await this.db
      .insert(clientNotes)
      .values({ salonId, customerId, notes })
      .onConflictDoUpdate({ target: [clientNotes.salonId, clientNotes.customerId], set: { notes, updatedAt: new Date() } })
      .returning();
    return row;
  }
}
