import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';

export type OutgoingEmail = { to: string; subject: string; html: string; text: string; idempotencyKey: string };
export type DeliveryResult = { provider: string; messageId: string | null };

/**
 * Sends email through Resend when RESEND_API_KEY is set. Without a key (demo
 * and tests) it logs the email instead, so the whole flow is still observable.
 */
@Injectable()
export class EmailTransport {
  private readonly logger = new Logger('Email');
  private readonly resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
  private readonly from = process.env.EMAIL_FROM || 'Velora <onboarding@resend.dev>';

  get provider() {
    return this.resend ? 'resend' : 'console';
  }

  async send(email: OutgoingEmail): Promise<DeliveryResult> {
    if (!this.resend) {
      if (process.env.EMAIL_LOGS !== 'off') this.logger.log(`(not sent — no RESEND_API_KEY) to=${email.to} subject="${email.subject}"`);
      return { provider: 'console', messageId: null };
    }
    const { data, error } = await this.resend.emails.send(
      { from: this.from, to: [email.to], subject: email.subject, html: email.html, text: email.text },
      // Resend de-duplicates retries carrying the same key, so a retry after a timeout never sends twice.
      { idempotencyKey: email.idempotencyKey },
    );
    if (error) throw new Error(`${error.name}: ${error.message}`);
    return { provider: 'resend', messageId: data?.id ?? null };
  }
}
