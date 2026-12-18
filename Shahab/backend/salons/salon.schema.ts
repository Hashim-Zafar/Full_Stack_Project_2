import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, numeric, primaryKey, smallint, text, unique, uuid, varchar } from 'drizzle-orm/pg-core';
import { createdAt, id, updatedAt } from '../../../shared/db/columns';
import { velora } from '../../../shared/db/namespace';

/** Platform-wide service categories. Salons can only list services under these. */
export const categories = velora.table('categories', {
  id: id(),
  slug: varchar('slug', { length: 60 }).notNull().unique(),
  name: varchar('name', { length: 80 }).notNull(),
  description: varchar('description', { length: 240 }).notNull().default(''),
  icon: varchar('icon', { length: 40 }).notNull().default('sparkles'),
  sortOrder: smallint('sort_order').notNull().default(0),
});

export const salonStatus = velora.enum('salon_status', ['draft', 'published', 'suspended']);

/** A tenant. Every salon-owned row carries salon_id so data stays isolated per salon. */
export const salons = velora.table(
  'salons',
  {
    id: id(),
    slug: varchar('slug', { length: 80 }).notNull().unique(),
    name: varchar('name', { length: 120 }).notNull(),
    tagline: varchar('tagline', { length: 160 }).notNull().default(''),
    description: text('description').notNull().default(''),
    phone: varchar('phone', { length: 32 }).notNull(),
    email: varchar('email', { length: 254 }).notNull(),
    addressLine: varchar('address_line', { length: 200 }).notNull(),
    area: varchar('area', { length: 80 }).notNull().default(''),
    city: varchar('city', { length: 80 }).notNull(),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Karachi'),
    currency: varchar('currency', { length: 3 }).notNull().default('PKR'),
    coverImageUrl: text('cover_image_url'),
    accentColor: varchar('accent_color', { length: 7 }).notNull().default('#6d28d9'),
    status: salonStatus('status').notNull().default('draft'),

    // Booking policy (each salon configures its own rules).
    slotIntervalMinutes: smallint('slot_interval_minutes').notNull().default(15),
    minLeadMinutes: integer('min_lead_minutes').notNull().default(60),
    maxAdvanceDays: smallint('max_advance_days').notNull().default(60),
    cancellationNoticeHours: smallint('cancellation_notice_hours').notNull().default(2),

    // Denormalised review aggregate, updated in the same transaction as each review.
    ratingAverage: numeric('rating_average', { precision: 3, scale: 2, mode: 'number' }).notNull().default(0),
    ratingCount: integer('rating_count').notNull().default(0),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('salons_city_status_idx').on(t.city, t.status),
    check('salons_slot_interval_chk', sql`${t.slotIntervalMinutes} in (5, 10, 15, 20, 30, 60)`),
    check('salons_lead_chk', sql`${t.minLeadMinutes} between 0 and 10080`),
    check('salons_advance_chk', sql`${t.maxAdvanceDays} between 1 and 365`),
    check('salons_notice_chk', sql`${t.cancellationNoticeHours} between 0 and 168`),
  ],
);

/** Opening hours shown to customers; staff shifts must fit inside them. Missing weekday = closed. */
export const salonHours = velora.table(
  'salon_hours',
  {
    salonId: uuid('salon_id').notNull().references(() => salons.id, { onDelete: 'cascade' }),
    weekday: smallint('weekday').notNull(),
    opensAt: smallint('opens_at').notNull(),
    closesAt: smallint('closes_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.salonId, t.weekday] }),
    check('salon_hours_weekday_chk', sql`${t.weekday} between 0 and 6`),
    check('salon_hours_range_chk', sql`${t.opensAt} >= 0 and ${t.opensAt} < ${t.closesAt} and ${t.closesAt} <= 1440`),
  ],
);

export const services = velora.table(
  'services',
  {
    id: id(),
    salonId: uuid('salon_id').notNull().references(() => salons.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id').notNull().references(() => categories.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 120 }).notNull(),
    description: varchar('description', { length: 600 }).notNull().default(''),
    durationMinutes: smallint('duration_minutes').notNull(),
    bufferMinutes: smallint('buffer_minutes').notNull().default(0),
    price: integer('price').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: smallint('sort_order').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('services_salon_idx').on(t.salonId),
    // Composite unique key lets child tables prove a service belongs to the same salon.
    unique('services_salon_id_key').on(t.salonId, t.id),
    check('services_duration_chk', sql`${t.durationMinutes} between 5 and 600 and ${t.durationMinutes} % 5 = 0`),
    check('services_buffer_chk', sql`${t.bufferMinutes} between 0 and 120`),
    check('services_price_chk', sql`${t.price} >= 0`),
  ],
);
