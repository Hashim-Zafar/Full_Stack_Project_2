import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression, Interval } from '@nestjs/schedule';
import { BookingsService, reminderWindow } from '../bookings/bookings.service';
import { OutboxService } from './outbox.service';

const jobsEnabled = () => process.env.BACKGROUND_JOBS !== 'off';

/** Background jobs: deliver queued emails and queue next-day reminders. */
@Injectable()
export class NotificationJobs {
  private readonly logger = new Logger('Jobs');
  private delivering = false;

  constructor(private readonly outbox: OutboxService, private readonly bookings: BookingsService) {}

  @Interval(5_000)
  async deliverOutbox() {
    if (!jobsEnabled() || this.delivering) return;
    this.delivering = true; // never overlap two runs inside one process
    try {
      const { sent, failed } = await this.outbox.deliverDue();
      if (sent || failed) this.logger.log(`Outbox: ${sent} sent, ${failed} failed`);
    } catch (error) {
      this.logger.error('Outbox run failed', error instanceof Error ? error.stack : error);
    } finally {
      this.delivering = false;
    }
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  async queueReminders() {
    if (!jobsEnabled()) return;
    const { start, end } = reminderWindow();
    const queued = await this.bookings.queueReminders(start, end);
    if (queued) this.logger.log(`Queued ${queued} reminder(s)`);
  }
}
