import { skillharbor } from '../../../shared/db/namespace';
import { uuid, text, integer, timestamp, index, check, primaryKey } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from '../auth/schema';
import { requests } from '../../../Hashim/backend/requests/schema';
import { providers } from '../../../Shahab/backend/providers/schema';

export const messages = skillharbor.table('messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  requestId: uuid('request_id').references(() => requests.id).notNull(),
  senderId: uuid('sender_id').references(() => users.id).notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, t => [index('messages_request_idx').on(t.requestId, t.createdAt)]);
export const reviews = skillharbor.table('reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  requestId: uuid('request_id').references(() => requests.id).notNull().unique(),
  providerId: uuid('provider_id').references(() => providers.id).notNull(),
  customerId: uuid('customer_id').references(() => users.id).notNull(),
  rating: integer('rating').notNull(),
  body: text('body').notNull(),
  response: text('response'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, t => [index('reviews_provider_idx').on(t.providerId), check('review_rating_range', sql`${t.rating} between 1 and 5`)]);
export const interests = skillharbor.table('provider_interests', {
  customerId: uuid('customer_id').references(() => users.id).notNull(),
  providerId: uuid('provider_id').references(() => providers.id).notNull(),
  views: integer('views').notNull().default(1),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, t => [primaryKey({ columns: [t.customerId, t.providerId] })]);
