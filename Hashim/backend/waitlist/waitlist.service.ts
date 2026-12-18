import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { type Database, type Executor, InjectDb } from '../../../shared/db/database';
import { todayIn } from '../../../shared/time/zoned-time';
import { profiles } from '../../../Bilal/backend/identity/identity.schema';
import type { AuthUser } from '../../../Bilal/backend/identity/identity.types';
import { salons, services } from '../../../Shahab/backend/salons/salon.schema';
import { AvailabilityService } from '../availability/availability.service';
import { waitlistEntries } from '../bookings/booking.schema';
import type { WaitlistInput } from '../bookings/booking.dto';
import { templates } from '../notifications/email.templates';
import { OutboxService } from '../notifications/outbox.service';

/**
 * Waitlist: when a day is fully booked a customer can ask to be told if a
 * slot opens. Whenever a booking is cancelled or moved away, the engine
 * re-runs availability for each waiting entry on that date and emails the
 * customers for whom a slot now exists.
 */
@Injectable()
export class WaitlistService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly availability: AvailabilityService,
    private readonly outbox: OutboxService,
  ) {}

  async join(user: AuthUser, input: WaitlistInput) {
    const { ctx } = await this.availability.context(this.db, input.salonId, [{ serviceId: input.serviceId, staffId: input.staffId }]);
    if (input.date < todayIn(ctx.salon.timezone)) throw new BadRequestException('Choose today or a future date.');
    const [row] = await this.db
      .insert(waitlistEntries)
      .values({ salonId: input.salonId, customerId: user.id, serviceId: input.serviceId, staffId: input.staffId, date: input.date })
      .onConflictDoNothing()
      .returning();
    if (!row) throw new ConflictException("You're already on the waitlist for that day.");
    return row;
  }

  mine(user: AuthUser) {
    return this.db
      .select({
        id: waitlistEntries.id, date: waitlistEntries.date, status: waitlistEntries.status, notifiedAt: waitlistEntries.notifiedAt,
        salonName: salons.name, salonSlug: salons.slug, serviceName: services.name,
      })
      .from(waitlistEntries)
      .innerJoin(salons, eq(salons.id, waitlistEntries.salonId))
      .innerJoin(services, eq(services.id, waitlistEntries.serviceId))
      .where(and(eq(waitlistEntries.customerId, user.id), inArray(waitlistEntries.status, ['waiting', 'notified'])))
      .orderBy(asc(waitlistEntries.date));
  }

  async leave(user: AuthUser, id: string) {
    const rows = await this.db
      .update(waitlistEntries)
      .set({ status: 'closed' })
      .where(and(eq(waitlistEntries.id, id), eq(waitlistEntries.customerId, user.id)))
      .returning();
    if (!rows.length) throw new NotFoundException('Waitlist entry not found.');
    return { left: true };
  }

  /** Called inside the booking transaction after a booking frees up time. */
  async notifyOpenings(tx: Executor, salonId: string, dates: string[]) {
    const waiting = await tx
      .select({ entry: waitlistEntries, customerName: profiles.fullName, email: profiles.email, salonName: salons.name, salonSlug: salons.slug, serviceName: services.name })
      .from(waitlistEntries)
      .innerJoin(profiles, eq(profiles.id, waitlistEntries.customerId))
      .innerJoin(salons, eq(salons.id, waitlistEntries.salonId))
      .innerJoin(services, eq(services.id, waitlistEntries.serviceId))
      .where(and(eq(waitlistEntries.salonId, salonId), inArray(waitlistEntries.date, dates), eq(waitlistEntries.status, 'waiting')));

    for (const w of waiting) {
      const prepared = await this.availability
        .context(tx, salonId, [{ serviceId: w.entry.serviceId, staffId: w.entry.staffId }])
        .catch(() => null); // service or professional no longer offered
      if (!prepared) continue;
      const slots = await this.availability.slotsForDate(tx, prepared.ctx, prepared.items, w.entry.date);
      if (!slots.length) continue;
      await this.outbox.enqueue(tx, [{
        topic: 'waitlist.opening',
        dedupeKey: `waitlist.opening:${w.entry.id}`,
        recipient: w.email,
        salonId,
        email: templates.waitlistOpening({ customerName: w.customerName, salonName: w.salonName, salonSlug: w.salonSlug, serviceName: w.serviceName, date: w.entry.date }),
      }]);
      await tx.update(waitlistEntries).set({ status: 'notified', notifiedAt: new Date() }).where(eq(waitlistEntries.id, w.entry.id));
    }
  }

  /** A customer who books the day they were waiting for leaves the waitlist automatically. */
  async closeFor(tx: Executor, customerId: string, salonId: string, serviceIds: string[], date: string) {
    await tx
      .update(waitlistEntries)
      .set({ status: 'closed' })
      .where(and(
        eq(waitlistEntries.customerId, customerId), eq(waitlistEntries.salonId, salonId), eq(waitlistEntries.date, date),
        inArray(waitlistEntries.serviceId, serviceIds), inArray(waitlistEntries.status, ['waiting', 'notified']),
      ));
  }
}
