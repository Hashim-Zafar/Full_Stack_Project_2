import { skillharbor } from '../../../shared/db/namespace';
import { uuid, text, varchar, integer, timestamp, index, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from '../../../Bilal/backend/auth/schema';
import { providers } from '../../../Shahab/backend/providers/schema';

export const requestStatus = skillharbor.enum('request_status', ['requested', 'quoted', 'accepted', 'scheduled', 'completed', 'cancelled']);
export const requests = skillharbor.table('service_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  customerId: uuid('customer_id').references(() => users.id).notNull(),
  providerId: uuid('provider_id').references(() => providers.id).notNull(),
  title: varchar('title', { length: 160 }).notNull(),
  description: text('description').notNull(),
  budget: integer('budget').notNull(),
  status: requestStatus('status').notNull().default('requested'),
  quoteAmount: integer('quote_amount'),
  quoteNote: text('quote_note'),
  durationMinutes: integer('duration_minutes'),
  startAt: timestamp('start_at', { withTimezone: true }),
  endAt: timestamp('end_at', { withTimezone: true }),
  cancellationReason: text('cancellation_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, t => [
  index('requests_customer_idx').on(t.customerId, t.status),
  index('requests_provider_idx').on(t.providerId, t.status, t.startAt),
  check('requests_budget_positive', sql`${t.budget} > 0`),
  check('requests_quote_positive', sql`${t.quoteAmount} is null or ${t.quoteAmount} > 0`),
  check('requests_times_valid', sql`(${t.startAt} is null and ${t.endAt} is null) or (${t.startAt} is not null and ${t.endAt} is not null and ${t.startAt} < ${t.endAt})`),
]);
export const paymentStatus = skillharbor.enum('payment_status', ['simulated_paid', 'simulated_refunded']);
export const payments = skillharbor.table('simulated_payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  requestId: uuid('request_id').references(() => requests.id).notNull().unique(),
  amount: integer('amount').notNull(),
  status: paymentStatus('status').notNull().default('simulated_paid'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, t => [check('payments_amount_positive', sql`${t.amount} > 0`)]);
