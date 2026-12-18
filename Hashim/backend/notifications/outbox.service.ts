import { Injectable, Logger } from '@nestjs/common';
import { desc, eq, sql } from 'drizzle-orm';
import { type Database, type Executor, InjectDb } from '../../../shared/db/database';
import type { Email } from './email.templates';
import { EmailTransport } from './email.transport';
import { notificationOutbox } from './outbox.schema';

const MAX_ATTEMPTS = 6;
const BATCH_SIZE = 20;
/** A row stuck in "processing" this long (worker crashed) is picked up again. */
const STALE_LOCK = "interval '5 minutes'";

export type OutboxMessage = {
  topic: string;
  /** Unique per logical notification: enqueueing the same key twice is a no-op. */
  dedupeKey: string;
  recipient: string;
  email: Email;
  salonId?: string;
  bookingId?: string;
};

@Injectable()
export class OutboxService {
  private readonly logger = new Logger('Outbox');

  constructor(@InjectDb() private readonly db: Database, private readonly transport: EmailTransport) {}

  /** Call inside the same transaction as the business change that triggers the email. */
  async enqueue(tx: Executor, messages: OutboxMessage[]) {
    if (!messages.length) return;
    await tx
      .insert(notificationOutbox)
      .values(messages.map((m) => ({
        topic: m.topic, dedupeKey: m.dedupeKey, recipient: m.recipient, subject: m.email.subject.slice(0, 200),
        html: m.email.html, text: m.email.text, salonId: m.salonId, bookingId: m.bookingId,
      })))
      .onConflictDoNothing({ target: notificationOutbox.dedupeKey });
  }

  /**
   * Claims a batch of due messages and delivers them.
   * `FOR UPDATE SKIP LOCKED` lets several API instances run the worker at the
   * same time without ever sending one message twice.
   * Failures retry with exponential backoff: 1, 2, 4, 8, 16 minutes, then "dead".
   */
  async deliverDue(): Promise<{ sent: number; failed: number }> {
    const claimed = await this.db.transaction(async (tx) => {
      const result = await tx.execute<{ id: string }>(sql`
        update ${notificationOutbox} set status = 'processing', locked_at = now(), attempts = attempts + 1
        where id in (
          select id from ${notificationOutbox}
          where (status = 'pending' and next_attempt_at <= now())
             or (status = 'processing' and locked_at < now() - ${sql.raw(STALE_LOCK)})
          order by next_attempt_at
          limit ${BATCH_SIZE}
          for update skip locked)
        returning id`);
      // postgres-js returns an array; PGlite returns { rows }.
      const rows = Array.isArray(result) ? result : (result as unknown as { rows: { id: string }[] }).rows;
      return (rows as { id: string }[]).map((r) => r.id);
    });

    let sent = 0;
    let failed = 0;
    for (const id of claimed) {
      const [row] = await this.db.select().from(notificationOutbox).where(eq(notificationOutbox.id, id));
      try {
        const delivery = await this.transport.send({ to: row.recipient, subject: row.subject, html: row.html, text: row.text, idempotencyKey: row.id });
        await this.db
          .update(notificationOutbox)
          .set({ status: 'sent', sentAt: new Date(), provider: delivery.provider, providerMessageId: delivery.messageId, lastError: null, lockedAt: null })
          .where(eq(notificationOutbox.id, id));
        sent++;
      } catch (error) {
        failed++;
        const dead = row.attempts >= MAX_ATTEMPTS;
        const backoffMinutes = 2 ** (row.attempts - 1);
        await this.db
          .update(notificationOutbox)
          .set({
            status: dead ? 'dead' : 'pending',
            lockedAt: null,
            lastError: String(error instanceof Error ? error.message : error).slice(0, 500),
            nextAttemptAt: new Date(Date.now() + backoffMinutes * 60_000),
          })
          .where(eq(notificationOutbox.id, id));
        this.logger.warn(`Delivery failed for ${id} (attempt ${row.attempts}${dead ? ', giving up' : ''})`);
      }
    }
    return { sent, failed };
  }

  /** Notification log for a salon's dashboard. */
  forSalon(salonId: string) {
    return this.db
      .select({
        id: notificationOutbox.id, topic: notificationOutbox.topic, recipient: notificationOutbox.recipient, subject: notificationOutbox.subject,
        status: notificationOutbox.status, attempts: notificationOutbox.attempts, provider: notificationOutbox.provider,
        lastError: notificationOutbox.lastError, createdAt: notificationOutbox.createdAt, sentAt: notificationOutbox.sentAt, bookingId: notificationOutbox.bookingId,
      })
      .from(notificationOutbox)
      .where(eq(notificationOutbox.salonId, salonId))
      .orderBy(desc(notificationOutbox.createdAt))
      .limit(100);
  }

  async preview(salonId: string, id: string) {
    const [row] = await this.db.select({ html: notificationOutbox.html, salonId: notificationOutbox.salonId }).from(notificationOutbox).where(eq(notificationOutbox.id, id));
    return row?.salonId === salonId ? row.html : null;
  }
}
