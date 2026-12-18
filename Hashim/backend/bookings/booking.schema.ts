import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, index, integer, jsonb, smallint, text, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { createdAt, id, instant, updatedAt } from '../../../shared/db/columns';
import { velora } from '../../../shared/db/namespace';
import { profiles } from '../../../Bilal/backend/identity/identity.schema';
import { salons, services } from '../../../Shahab/backend/salons/salon.schema';
import { staff } from '../../../Shahab/backend/team/team.schema';

export const bookingStatus = velora.enum('booking_status', ['confirmed', 'completed', 'no_show', 'cancelled']);
export const cancelledBy = velora.enum('cancelled_by', ['customer', 'salon']);

/** One appointment visit. It can contain several services (booking_items). */
export const bookings = velora.table(
  'bookings',
  {
    id: id(),
    reference: varchar('reference', { length: 12 }).notNull().unique(),
    salonId: uuid('salon_id').notNull().references(() => salons.id, { onDelete: 'restrict' }),
    customerId: uuid('customer_id').notNull().references(() => profiles.id, { onDelete: 'restrict' }),
    status: bookingStatus('status').notNull().default('confirmed'),
    startsAt: instant('starts_at').notNull(),
    endsAt: instant('ends_at').notNull(),
    totalPrice: integer('total_price').notNull(),
    currency: varchar('currency', { length: 3 }).notNull(),
    customerNote: varchar('customer_note', { length: 500 }).notNull().default(''),
    cancelledBy: cancelledBy('cancelled_by'),
    cancellationReason: varchar('cancellation_reason', { length: 300 }),
    cancelledAt: instant('cancelled_at'),
    reminderQueuedAt: instant('reminder_queued_at'),
    /** Client-generated key so a retried "Confirm" click never creates two bookings. */
    idempotencyKey: varchar('idempotency_key', { length: 64 }),
    /** Optimistic-concurrency counter, bumped on every state change. */
    version: integer('version').notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('bookings_salon_start_idx').on(t.salonId, t.startsAt),
    index('bookings_customer_start_idx').on(t.customerId, t.startsAt),
    uniqueIndex('bookings_idempotency_key').on(t.customerId, t.idempotencyKey),
    check('bookings_range_chk', sql`${t.endsAt} > ${t.startsAt}`),
    check('bookings_cancel_chk', sql`(${t.status} = 'cancelled') = (${t.cancelledAt} is not null)`),
  ],
);

/**
 * One service inside a booking, performed by one professional.
 * `blocked_until` = ends_at + the service's clean-up buffer.
 *
 * A PostgreSQL EXCLUSION constraint (see migration 0001) makes it physically
 * impossible to store two blocking items for the same professional whose
 * [starts_at, blocked_until) ranges overlap — even under concurrent requests.
 */
export const bookingItems = velora.table(
  'booking_items',
  {
    id: id(),
    bookingId: uuid('booking_id').notNull().references(() => bookings.id, { onDelete: 'cascade' }),
    salonId: uuid('salon_id').notNull(),
    serviceId: uuid('service_id').notNull(),
    staffId: uuid('staff_id').notNull(),
    staffRequested: boolean('staff_requested').notNull().default(false),
    serviceName: varchar('service_name', { length: 120 }).notNull(),
    staffName: varchar('staff_name', { length: 120 }).notNull(),
    durationMinutes: smallint('duration_minutes').notNull(),
    price: integer('price').notNull(),
    position: smallint('position').notNull(),
    startsAt: instant('starts_at').notNull(),
    endsAt: instant('ends_at').notNull(),
    blockedUntil: instant('blocked_until').notNull(),
    blocksTime: boolean('blocks_time').notNull().default(true),
  },
  (t) => [
    index('booking_items_booking_idx').on(t.bookingId),
    index('booking_items_staff_time_idx').on(t.staffId, t.startsAt),
    foreignKey({ columns: [t.salonId, t.serviceId], foreignColumns: [services.salonId, services.id], name: 'booking_items_service_fk' }).onDelete('restrict'),
    foreignKey({ columns: [t.salonId, t.staffId], foreignColumns: [staff.salonId, staff.id], name: 'booking_items_staff_fk' }).onDelete('restrict'),
    check('booking_items_range_chk', sql`${t.startsAt} < ${t.endsAt} and ${t.endsAt} <= ${t.blockedUntil}`),
  ],
);

/** Append-only audit trail of everything that happened to a booking. */
export const bookingEvents = velora.table(
  'booking_events',
  {
    id: id(),
    bookingId: uuid('booking_id').notNull().references(() => bookings.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 40 }).notNull(),
    actorId: uuid('actor_id'),
    actorRole: varchar('actor_role', { length: 20 }).notNull(),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index('booking_events_booking_idx').on(t.bookingId, t.createdAt)],
);

export const waitlistStatus = velora.enum('waitlist_status', ['waiting', 'notified', 'closed']);

/** "Tell me if a slot opens up" requests for fully booked days. */
export const waitlistEntries = velora.table(
  'waitlist_entries',
  {
    id: id(),
    salonId: uuid('salon_id').notNull().references(() => salons.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    serviceId: uuid('service_id').notNull(),
    staffId: uuid('staff_id'),
    date: date('date', { mode: 'string' }).notNull(),
    status: waitlistStatus('status').notNull().default('waiting'),
    notifiedAt: instant('notified_at'),
    createdAt: createdAt(),
  },
  (t) => [
    index('waitlist_lookup_idx').on(t.salonId, t.date, t.status),
    uniqueIndex('waitlist_one_active_key').on(t.customerId, t.serviceId, t.date).where(sql`${t.status} = 'waiting'`),
    foreignKey({ columns: [t.salonId, t.serviceId], foreignColumns: [services.salonId, services.id], name: 'waitlist_service_fk' }).onDelete('cascade'),
  ],
);
