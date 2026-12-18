import { index, integer, text, uuid, varchar } from 'drizzle-orm/pg-core';
import { createdAt, id, instant } from '../../../shared/db/columns';
import { velora } from '../../../shared/db/namespace';

export const outboxStatus = velora.enum('outbox_status', ['pending', 'processing', 'sent', 'dead']);

/**
 * Transactional outbox. Emails are INSERTED in the same database transaction
 * as the booking change that caused them, then a background worker delivers
 * them through Resend with retries. So an email is never sent for a booking
 * that rolled back, and never lost if Resend is temporarily down.
 */
export const notificationOutbox = velora.table(
  'notification_outbox',
  {
    id: id(),
    topic: varchar('topic', { length: 40 }).notNull(),
    dedupeKey: varchar('dedupe_key', { length: 120 }).notNull().unique(),
    recipient: varchar('recipient', { length: 254 }).notNull(),
    subject: varchar('subject', { length: 200 }).notNull(),
    html: text('html').notNull(),
    text: text('text').notNull(),
    salonId: uuid('salon_id'),
    bookingId: uuid('booking_id'),
    status: outboxStatus('status').notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: instant('next_attempt_at').defaultNow().notNull(),
    lockedAt: instant('locked_at'),
    lastError: varchar('last_error', { length: 500 }),
    provider: varchar('provider', { length: 20 }),
    providerMessageId: varchar('provider_message_id', { length: 120 }),
    sentAt: instant('sent_at'),
    createdAt: createdAt(),
  },
  (t) => [
    index('outbox_due_idx').on(t.status, t.nextAttemptAt),
    index('outbox_salon_idx').on(t.salonId, t.createdAt),
  ],
);
