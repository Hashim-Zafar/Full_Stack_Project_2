import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, primaryKey, smallint, unique, uuid, varchar } from 'drizzle-orm/pg-core';
import { createdAt, id, instant, updatedAt } from '../../../shared/db/columns';
import { velora } from '../../../shared/db/namespace';
import { salons, services } from '../salons/salon.schema';

/** A professional working at a salon. They may or may not have a login (see salon_members). */
export const staff = velora.table(
  'staff',
  {
    id: id(),
    salonId: uuid('salon_id').notNull().references(() => salons.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    title: varchar('title', { length: 80 }).notNull().default('Stylist'),
    email: varchar('email', { length: 254 }),
    phone: varchar('phone', { length: 32 }),
    bio: varchar('bio', { length: 600 }).notNull().default(''),
    color: varchar('color', { length: 7 }).notNull().default('#8b5cf6'),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: smallint('sort_order').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('staff_salon_idx').on(t.salonId), unique('staff_salon_id_key').on(t.salonId, t.id)],
);

/**
 * Which services each professional can perform (their specialisation).
 * The composite foreign keys guarantee the staff member and the service belong
 * to the SAME salon — one tenant can never link another tenant's rows.
 */
export const staffServices = velora.table(
  'staff_services',
  {
    salonId: uuid('salon_id').notNull(),
    staffId: uuid('staff_id').notNull(),
    serviceId: uuid('service_id').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.staffId, t.serviceId] }),
    index('staff_services_service_idx').on(t.serviceId),
    foreignKey({ columns: [t.salonId, t.staffId], foreignColumns: [staff.salonId, staff.id], name: 'staff_services_staff_fk' }).onDelete('cascade'),
    foreignKey({ columns: [t.salonId, t.serviceId], foreignColumns: [services.salonId, services.id], name: 'staff_services_service_fk' }).onDelete('cascade'),
  ],
);

/** Recurring weekly working hours. A staff member may have several shifts per day (split shifts). */
export const weeklyShifts = velora.table(
  'weekly_shifts',
  {
    id: id(),
    salonId: uuid('salon_id').notNull(),
    staffId: uuid('staff_id').notNull(),
    weekday: smallint('weekday').notNull(),
    startMinute: smallint('start_minute').notNull(),
    endMinute: smallint('end_minute').notNull(),
  },
  (t) => [
    index('weekly_shifts_staff_idx').on(t.staffId, t.weekday),
    foreignKey({ columns: [t.salonId, t.staffId], foreignColumns: [staff.salonId, staff.id], name: 'weekly_shifts_staff_fk' }).onDelete('cascade'),
    check('weekly_shifts_weekday_chk', sql`${t.weekday} between 0 and 6`),
    check('weekly_shifts_range_chk', sql`${t.startMinute} >= 0 and ${t.startMinute} < ${t.endMinute} and ${t.endMinute} <= 1440`),
  ],
);

/** Leave, breaks and blocked time. Covers a full day or any part of one (or several days). */
export const timeOff = velora.table(
  'time_off',
  {
    id: id(),
    salonId: uuid('salon_id').notNull(),
    staffId: uuid('staff_id').notNull(),
    startsAt: instant('starts_at').notNull(),
    endsAt: instant('ends_at').notNull(),
    reason: varchar('reason', { length: 200 }).notNull().default(''),
    createdBy: uuid('created_by'),
    createdAt: createdAt(),
  },
  (t) => [
    index('time_off_staff_range_idx').on(t.staffId, t.startsAt, t.endsAt),
    foreignKey({ columns: [t.salonId, t.staffId], foreignColumns: [staff.salonId, staff.id], name: 'time_off_staff_fk' }).onDelete('cascade'),
    check('time_off_range_chk', sql`${t.endsAt} > ${t.startsAt}`),
  ],
);
