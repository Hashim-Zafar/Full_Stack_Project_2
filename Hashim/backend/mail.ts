import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { eq, lte, lt, and } from 'drizzle-orm';
import { Database, InjectDb, demoEnabled } from '../../shared/db/database';
import { time, money } from '../../shared/model';
import { Booking, mail } from './schema';

export async function notify(
  db: Database,
  b: Booking,
  salon: { email: string; data: { name: string; address: string; city: string } },
  action: string,
  byOwner?: boolean,
) {
  const subject = 'Bloom · ' + action + ' · ' + salon.data.name.replace(/[\r\n]/g, ' ');
  const body = [
    action,
    b.name,
    salon.data.name,
    salon.data.address + ', ' + salon.data.city,
    b.date + ' (Pakistan time)',
    ...b.segments.map(
      (s) => time(s.start) + ' – ' + time(s.end) + ' ' + s.label + ' with ' + s.technician,
    ),
    money(b.segments.reduce((n, s) => n + s.price, 0)),
    b.reason,
    'Reference ' + b.id,
  ]
    .filter(Boolean)
    .join('\n');
  const recipients =
    byOwner === undefined ? [b.email, salon.email] : [byOwner ? b.email : salon.email];
  await db.insert(mail).values(recipients.map((recipient) => ({ recipient, subject, body })));
}
@Injectable()
export class MailWorker implements OnModuleInit, OnModuleDestroy {
  constructor(@InjectDb() private db: Database) {}
  private timer?: NodeJS.Timeout;
  private running = false;
  onModuleInit() {
    if (demoEnabled()) return;
    if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
      console.warn('Resend is unconfigured. Booking emails will remain queued.');
      return;
    }
    this.timer = setInterval(
      () => void this.flush().catch(() => console.error('Email queue unavailable')),
      5000,
    );
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async flush() {
    if (this.running) return;
    this.running = true;
    try {
      const rows = await this.db
        .select()
        .from(mail)
        .where(and(lte(mail.due, new Date()), lt(mail.attempts, 10)))
        .orderBy(mail.due)
        .limit(5);
      for (const row of rows) {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
            'Content-Type': 'application/json',
            'Idempotency-Key': row.id,
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL,
            to: [row.recipient],
            subject: row.subject,
            text: row.body,
          }),
          signal: AbortSignal.timeout(8000),
        }).catch(() => null);
        if (response?.ok) await this.db.delete(mail).where(eq(mail.id, row.id));
        else {
          console.warn('Email delivery failed', row.id, response?.status);
          await this.db
            .update(mail)
            .set({
              attempts: row.attempts + 1,
              due: new Date(Date.now() + 30000 * 2 ** row.attempts),
            })
            .where(eq(mail.id, row.id));
        }
      }
    } finally {
      this.running = false;
    }
  }
}
