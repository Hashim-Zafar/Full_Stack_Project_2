import { NotFoundException } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import type { Executor } from '../../../shared/db/database';
import { profiles } from '../../../Bilal/backend/identity/identity.schema';
import { salons } from '../../../Shahab/backend/salons/salon.schema';
import type { BookingSnapshot } from '../notifications/email.templates';
import { bookingItems, bookings } from './booking.schema';

/** Loads a booking with its salon, customer and items, as used by emails and API responses. */
export async function loadBooking(db: Executor, bookingId: string) {
  const [row] = await db
    .select({ booking: bookings, salon: salons, customer: profiles })
    .from(bookings)
    .innerJoin(salons, eq(salons.id, bookings.salonId))
    .innerJoin(profiles, eq(profiles.id, bookings.customerId))
    .where(eq(bookings.id, bookingId));
  if (!row) throw new NotFoundException('Booking not found.');
  const items = await db.select().from(bookingItems).where(eq(bookingItems.bookingId, bookingId)).orderBy(asc(bookingItems.position));
  return { ...row, items };
}

export type LoadedBooking = Awaited<ReturnType<typeof loadBooking>>;

export function snapshotOf(b: LoadedBooking): BookingSnapshot {
  return {
    reference: b.booking.reference,
    salonName: b.salon.name,
    salonAddress: [b.salon.addressLine, b.salon.area, b.salon.city].filter(Boolean).join(', '),
    salonPhone: b.salon.phone,
    timezone: b.salon.timezone,
    currency: b.booking.currency,
    customerName: b.customer.fullName,
    startsAt: b.booking.startsAt,
    totalPrice: b.booking.totalPrice,
    items: b.items.map((i) => ({ serviceName: i.serviceName, staffName: i.staffName, startsAt: i.startsAt, durationMinutes: i.durationMinutes })),
  };
}

/** Booking references look like VL7K3Q9MX2 — no 0/O/1/I to avoid confusion when read aloud. */
export function bookingReference(): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return 'VL' + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
