import { sql } from 'drizzle-orm';
import { index, text, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { createdAt, id, updatedAt } from '../../../shared/db/columns';
import { velora } from '../../../shared/db/namespace';
import { salons } from '../../../Shahab/backend/salons/salon.schema';
import { staff } from '../../../Shahab/backend/team/team.schema';

/**
 * One row per signed-in person. `id` equals the Supabase Auth user id, so the
 * identity provider and our database agree on who someone is. Every person is
 * a customer; salon permissions come from salon_members.
 */
export const profiles = velora.table(
  'profiles',
  {
    id: uuid('id').primaryKey(),
    email: varchar('email', { length: 254 }).notNull(),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    phone: varchar('phone', { length: 32 }),
    avatarUrl: text('avatar_url'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('profiles_email_key').on(sql`lower(${t.email})`)],
);

export const memberRole = velora.enum('member_role', ['owner', 'manager', 'staff']);
export const memberStatus = velora.enum('member_status', ['active', 'invited']);

/**
 * Who may manage which salon, and with which role (role-based access control
 * scoped per tenant). An invitation is a row with status 'invited' and no
 * user_id; it is claimed automatically when that email first signs in.
 */
export const salonMembers = velora.table(
  'salon_members',
  {
    id: id(),
    salonId: uuid('salon_id').notNull().references(() => salons.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => profiles.id, { onDelete: 'cascade' }),
    email: varchar('email', { length: 254 }).notNull(),
    role: memberRole('role').notNull(),
    status: memberStatus('status').notNull().default('active'),
    staffId: uuid('staff_id').references(() => staff.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('salon_members_email_key').on(t.salonId, sql`lower(${t.email})`),
    index('salon_members_user_idx').on(t.userId),
  ],
);
