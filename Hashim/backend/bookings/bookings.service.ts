import { ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, gt, gte, inArray, lt, lte, ne, sql } from 'drizzle-orm';
import { type Database, type Executor, InjectDb } from '../../../shared/db/database';
import { addDays, addMinutes, dayBounds, zonedParts } from '../../../shared/time/zoned-time';
import { IdentityService } from '../../../Bilal/backend/identity/identity.service';
import { profiles } from '../../../Bilal/backend/identity/identity.schema';
import type { AuthUser, SalonAccess } from '../../../Bilal/backend/identity/identity.types';
import { reviews } from '../../../Bilal/backend/engagement/engagement.schema';
import { salons } from '../../../Shahab/backend/salons/salon.schema';
import { SalonDirectory } from '../../../Shahab/backend/salon-directory.service';
import { AvailabilityService, type CartSelection } from '../availability/availability.service';
import { templates } from '../notifications/email.templates';
import { OutboxService } from '../notifications/outbox.service';
import { WaitlistService } from '../waitlist/waitlist.service';
import type { AvailabilityDaysInput, AvailabilityInput, CreateBookingInput } from './booking.dto';
import { type LoadedBooking, bookingReference, loadBooking, snapshotOf } from './booking-snapshot';
import { bookingEvents, bookingItems, bookings } from './booking.schema';

type Actor = { id: string; role: 'customer' | 'salon' };

/**
 * Booking lifecycle:
 *
 *            ┌──────────── reschedule ────────────┐
 *            ▼                                    │
 *   (create) CONFIRMED ──────────────────────────┘
 *            │   │   └── cancel (customer within policy / salon with reason) ──► CANCELLED
 *            │   └────── mark no-show (salon, after start time) ──────────────► NO_SHOW
 *            └────────── mark completed (salon) ──────────────────────────────► COMPLETED ──► review
 *
 * Every transition runs in one database transaction that also writes an
 * audit event and the outbox emails, so state, history and notifications
 * can never disagree.
 */
@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly availability: AvailabilityService,
    private readonly directory: SalonDirectory,
    private readonly outbox: OutboxService,
    private readonly waitlist: WaitlistService,
    private readonly identity: IdentityService,
  ) {}

  // ------------------------------------------------------------ availability

  async slots(input: AvailabilityInput) {
    const { ctx, items } = await this.availability.context(this.db, input.salonId, input.items);
    const slots = await this.availability.slotsForDate(this.db, ctx, items, input.date);
    const staffNames = new Map([...ctx.staffByService.values()].flat().map((s) => [s.id, s.name]));
    return {
      date: input.date,
      timezone: ctx.salon.timezone,
      slots: slots.map((s) => ({
        startsAt: new Date(s.start).toISOString(),
        endsAt: new Date(s.end).toISOString(),
        time: zonedParts(new Date(s.start), ctx.salon.timezone).minuteOfDay,
        assignments: s.assignments.map((a) => ({ serviceId: a.serviceId, staffId: a.staffId, staffName: staffNames.get(a.staffId) ?? '' })),
      })),
    };
  }

  /** Which of the next N days have at least one opening — powers the date strip. */
  async days(input: AvailabilityDaysInput) {
    const { ctx, items } = await this.availability.context(this.db, input.salonId, input.items);
    const dates = Array.from({ length: input.days }, (_, i) => addDays(input.from, i));
    const result = await this.availability.slotsForDates(this.db, ctx, items, dates);
    return dates.map((date) => {
      const slots = result.get(date) ?? [];
      return { date, available: slots.length > 0, count: slots.length, firstStartsAt: slots[0] ? new Date(slots[0].start).toISOString() : null };
    });
  }

  // ----------------------------------------------------------------- create

  async create(user: AuthUser, input: CreateBookingInput) {
    if (input.idempotencyKey) {
      const existing = await this.byIdempotencyKey(user.id, input.idempotencyKey);
      if (existing) return existing;
    }

    const bookingId = await this.db.transaction(async (tx) => {
      const { ctx, items } = await this.availability.context(tx, input.salonId, input.items);
      await this.lockStaff(tx, items.flatMap((i) => i.candidateStaffIds));

      // Re-check availability AFTER taking the locks: this is the authoritative check.
      const slot = await this.availability.slotAt(tx, ctx, items, input.startsAt);
      if (!slot) throw new ConflictException('Sorry, that time is no longer available. Please choose another slot.');
      const endsAt = new Date(slot.end);
      await this.assertCustomerFree(tx, user.id, input.startsAt, endsAt);

      const staffNames = new Map([...ctx.staffByService.values()].flat().map((s) => [s.id, s.name]));
      const total = items.reduce((sum, i) => sum + ctx.services.get(i.serviceId)!.price, 0);
      const [booking] = await tx
        .insert(bookings)
        .values({
          reference: bookingReference(), salonId: ctx.salon.id, customerId: user.id, startsAt: input.startsAt, endsAt,
          totalPrice: total, currency: ctx.salon.currency, customerNote: input.note, idempotencyKey: input.idempotencyKey,
        })
        .returning();

      await tx.insert(bookingItems).values(
        slot.assignments.map((a, position) => {
          const service = ctx.services.get(a.serviceId)!;
          return {
            bookingId: booking.id, salonId: ctx.salon.id, serviceId: a.serviceId, staffId: a.staffId,
            staffRequested: Boolean(items[position].requestedStaffId), serviceName: service.name, staffName: staffNames.get(a.staffId)!,
            durationMinutes: service.durationMinutes, price: service.price, position,
            startsAt: new Date(a.start), endsAt: new Date(a.end), blockedUntil: new Date(a.blockedUntil),
          };
        }),
      );
      await this.event(tx, booking.id, { id: user.id, role: 'customer' }, 'created', { items: slot.assignments.length, total });

      const loaded = await loadBooking(tx, booking.id);
      await this.outbox.enqueue(tx, [
        this.mail(loaded, 'booking.confirmed', loaded.customer.email, templates.customerConfirmed(snapshotOf(loaded))),
        this.mail(loaded, 'booking.new', loaded.salon.email, templates.salonNewBooking(snapshotOf(loaded))),
      ]);
      await this.waitlist.closeFor(tx, user.id, ctx.salon.id, items.map((i) => i.serviceId), zonedParts(input.startsAt, ctx.salon.timezone).date);
      return booking.id;
    });

    this.logger.log(`Booking ${bookingId} created`);
    return this.detail(bookingId);
  }

  // ----------------------------------------------------------- transitions

  async cancelByCustomer(user: AuthUser, bookingId: string, reason: string) {
    return this.transition(bookingId, async (tx, b) => {
      this.assertOwner(b, user);
      this.assertConfirmed(b);
      const noticeHours = b.salon.cancellationNoticeHours;
      if (b.booking.startsAt.getTime() - Date.now() < noticeHours * 3_600_000) {
        throw new ConflictException(`Online cancellation closes ${noticeHours} hour(s) before the appointment. Please call ${b.salon.name} on ${b.salon.phone}.`);
      }
      await this.cancel(tx, b, { id: user.id, role: 'customer' }, reason);
      const snap = snapshotOf(b);
      await this.outbox.enqueue(tx, [
        this.mail(b, 'booking.cancelled.salon-copy', b.salon.email, templates.salonCancelledByCustomer(snap, reason)),
        this.mail(b, 'booking.cancelled.customer-copy', b.customer.email, templates.customerCancelledByCustomer(snap)),
      ]);
    });
  }

  /** Emergency cancellation from the dashboard; the client is always emailed the reason. */
  async cancelBySalon(access: SalonAccess, user: AuthUser, bookingId: string, reason: string) {
    return this.transition(bookingId, async (tx, b) => {
      this.assertSalon(b, access);
      this.assertConfirmed(b);
      await this.cancel(tx, b, { id: user.id, role: 'salon' }, reason);
      await this.outbox.enqueue(tx, [this.mail(b, 'booking.cancelled.by-salon', b.customer.email, templates.customerCancelledBySalon(snapshotOf(b), reason))]);
    });
  }

  async rescheduleByCustomer(user: AuthUser, bookingId: string, startsAt: Date) {
    return this.transition(bookingId, async (tx, b) => {
      this.assertOwner(b, user);
      this.assertConfirmed(b);
      if (b.booking.startsAt.getTime() - Date.now() < b.salon.cancellationNoticeHours * 3_600_000) {
        throw new ConflictException(`Online changes close ${b.salon.cancellationNoticeHours} hour(s) before the appointment.`);
      }
      await this.reschedule(tx, b, startsAt, { id: user.id, role: 'customer' });
    });
  }

  async rescheduleBySalon(access: SalonAccess, user: AuthUser, bookingId: string, startsAt: Date) {
    return this.transition(bookingId, async (tx, b) => {
      this.assertSalon(b, access);
      this.assertConfirmed(b);
      await this.reschedule(tx, b, startsAt, { id: user.id, role: 'salon' }, { enforceWindow: false });
    });
  }

  async markCompleted(access: SalonAccess, user: AuthUser, bookingId: string) {
    return this.transition(bookingId, async (tx, b) => {
      this.assertSalon(b, access);
      this.assertConfirmed(b);
      await this.setStatus(tx, b, 'completed');
      await this.event(tx, b.booking.id, { id: user.id, role: 'salon' }, 'completed', {});
    });
  }

  async markNoShow(access: SalonAccess, user: AuthUser, bookingId: string) {
    return this.transition(bookingId, async (tx, b) => {
      this.assertSalon(b, access);
      this.assertConfirmed(b);
      if (b.booking.startsAt > new Date()) throw new ConflictException('A no-show can only be recorded after the start time.');
      await this.setStatus(tx, b, 'no_show');
      await this.event(tx, b.booking.id, { id: user.id, role: 'salon' }, 'no_show', {});
    });
  }

  // ------------------------------------------------------------------ reads

  async detail(bookingId: string) {
    const b = await loadBooking(this.db, bookingId);
    const [events, review] = await Promise.all([
      this.db.select().from(bookingEvents).where(eq(bookingEvents.bookingId, bookingId)).orderBy(asc(bookingEvents.createdAt)),
      this.db.select().from(reviews).where(eq(reviews.bookingId, bookingId)),
    ]);
    return {
      ...b.booking,
      salon: { id: b.salon.id, name: b.salon.name, slug: b.salon.slug, addressLine: b.salon.addressLine, area: b.salon.area, city: b.salon.city, phone: b.salon.phone, timezone: b.salon.timezone, accentColor: b.salon.accentColor, cancellationNoticeHours: b.salon.cancellationNoticeHours },
      customer: { id: b.customer.id, fullName: b.customer.fullName, email: b.customer.email, phone: b.customer.phone },
      items: b.items,
      events,
      review: review[0] ?? null,
    };
  }

  /** Customer or a member of the salon may view a booking. */
  async detailFor(user: AuthUser, bookingId: string) {
    const [row] = await this.db.select({ customerId: bookings.customerId, salonId: bookings.salonId }).from(bookings).where(eq(bookings.id, bookingId));
    if (!row) throw new NotFoundException('Booking not found.');
    if (row.customerId !== user.id && !(await this.identity.salonAccess(user.id, row.salonId, 'staff'))) {
      throw new NotFoundException('Booking not found.');
    }
    return this.detail(bookingId);
  }

  async mine(user: AuthUser, scope: 'upcoming' | 'past' | 'all') {
    const now = new Date();
    const filter =
      scope === 'upcoming' ? and(eq(bookings.status, 'confirmed'), gt(bookings.endsAt, now))
      : scope === 'past' ? sql`(${bookings.status} <> 'confirmed' or ${bookings.endsAt} <= ${now})`
      : undefined;
    const rows = await this.db
      .select({ booking: bookings, salonName: salons.name, salonSlug: salons.slug, salonCity: salons.city, salonArea: salons.area, accentColor: salons.accentColor, timezone: salons.timezone, noticeHours: salons.cancellationNoticeHours, reviewId: reviews.id, reviewRating: reviews.rating })
      .from(bookings)
      .innerJoin(salons, eq(salons.id, bookings.salonId))
      .leftJoin(reviews, eq(reviews.bookingId, bookings.id))
      .where(and(eq(bookings.customerId, user.id), filter))
      .orderBy(scope === 'upcoming' ? asc(bookings.startsAt) : desc(bookings.startsAt))
      .limit(200);
    const items = await this.itemsFor(rows.map((r) => r.booking.id));
    return rows.map((r) => ({
      ...r.booking,
      salon: { name: r.salonName, slug: r.salonSlug, city: r.salonCity, area: r.salonArea, accentColor: r.accentColor, timezone: r.timezone, cancellationNoticeHours: r.noticeHours },
      review: r.reviewId ? { id: r.reviewId, rating: r.reviewRating } : null,
      items: items.get(r.booking.id) ?? [],
    }));
  }

  /** Day view for the salon calendar: team columns with shifts, leave and appointments. */
  async calendar(access: SalonAccess, date: string) {
    const [salon] = await this.db.select().from(salons).where(eq(salons.id, access.salonId));
    const { start, end } = dayBounds(date, salon.timezone);
    const team = await this.directory.staffInSalon(this.db, access.salonId);
    const schedules = await this.directory.schedules(this.db, team.map((t) => t.id), start, end);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const appointments = await this.db
      .select({
        itemId: bookingItems.id, bookingId: bookings.id, reference: bookings.reference, status: bookings.status, staffId: bookingItems.staffId,
        serviceName: bookingItems.serviceName, startsAt: bookingItems.startsAt, endsAt: bookingItems.endsAt, blockedUntil: bookingItems.blockedUntil,
        price: bookingItems.price, customerId: profiles.id, customerName: profiles.fullName, customerPhone: profiles.phone, note: bookings.customerNote,
      })
      .from(bookingItems)
      .innerJoin(bookings, eq(bookings.id, bookingItems.bookingId))
      .innerJoin(profiles, eq(profiles.id, bookings.customerId))
      .where(and(eq(bookingItems.salonId, access.salonId), lt(bookingItems.startsAt, end), gt(bookingItems.endsAt, start)))
      .orderBy(asc(bookingItems.startsAt));
    return {
      date,
      timezone: salon.timezone,
      staff: team.map((t) => ({
        ...t,
        shifts: schedules.get(t.id)!.shifts.filter((s) => s.weekday === weekday).map(({ startMinute, endMinute }) => ({ startMinute, endMinute })),
        timeOff: schedules.get(t.id)!.timeOff,
      })),
      appointments,
    };
  }

  async forSalon(access: SalonAccess, q: { from: string; to: string; status?: string; staffId?: string }) {
    const [salon] = await this.db.select({ timezone: salons.timezone }).from(salons).where(eq(salons.id, access.salonId));
    const from = dayBounds(q.from, salon.timezone).start;
    const to = dayBounds(q.to, salon.timezone).end;
    const rows = await this.db
      .select({ booking: bookings, customerName: profiles.fullName, customerEmail: profiles.email, customerPhone: profiles.phone })
      .from(bookings)
      .innerJoin(profiles, eq(profiles.id, bookings.customerId))
      .where(and(
        eq(bookings.salonId, access.salonId), gte(bookings.startsAt, from), lte(bookings.startsAt, to),
        q.status ? eq(bookings.status, q.status as 'confirmed') : undefined,
        q.staffId ? sql`exists (select 1 from ${bookingItems} bi where bi.booking_id = ${bookings.id} and bi.staff_id = ${q.staffId})` : undefined,
      ))
      .orderBy(asc(bookings.startsAt))
      .limit(500);
    const items = await this.itemsFor(rows.map((r) => r.booking.id));
    return rows.map((r) => ({ ...r.booking, customer: { name: r.customerName, email: r.customerEmail, phone: r.customerPhone }, items: items.get(r.booking.id) ?? [] }));
  }

  // ---------------------------------------------------------------- helpers

  /** Loads + row-locks the booking, runs the change, returns the fresh detail. */
  private async transition(bookingId: string, change: (tx: Executor, b: LoadedBooking) => Promise<void>) {
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`select 1 from ${bookings} where id = ${bookingId} for update`);
      const b = await loadBooking(tx, bookingId);
      await change(tx, b);
    });
    return this.detail(bookingId);
  }

  private async cancel(tx: Executor, b: LoadedBooking, actor: Actor, reason: string) {
    await tx
      .update(bookings)
      .set({ status: 'cancelled', cancelledBy: actor.role, cancellationReason: reason || null, cancelledAt: new Date(), version: sql`${bookings.version} + 1` })
      .where(eq(bookings.id, b.booking.id));
    await tx.update(bookingItems).set({ blocksTime: false }).where(eq(bookingItems.bookingId, b.booking.id));
    await this.event(tx, b.booking.id, actor, 'cancelled', { reason });
    // The freed time may satisfy someone on the waitlist.
    await this.waitlist.notifyOpenings(tx, b.salon.id, [zonedParts(b.booking.startsAt, b.salon.timezone).date]);
  }

  private async reschedule(tx: Executor, b: LoadedBooking, startsAt: Date, actor: Actor, options: { enforceWindow?: boolean } = {}) {
    const cart: CartSelection[] = b.items.map((i) => ({ serviceId: i.serviceId, staffId: i.staffRequested ? i.staffId : null }));
    const { ctx, items } = await this.availability.context(tx, b.salon.id, cart, false);
    await this.lockStaff(tx, items.flatMap((i) => i.candidateStaffIds));
    const slot = await this.availability.slotAt(tx, ctx, items, startsAt, { ignoreBookingId: b.booking.id, ...options });
    if (!slot) throw new ConflictException('That new time is not available.');
    const endsAt = new Date(slot.end);
    await this.assertCustomerFree(tx, b.customer.id, startsAt, endsAt, b.booking.id);

    const staffNames = new Map([...ctx.staffByService.values()].flat().map((s) => [s.id, s.name]));
    // Old rows stop blocking first, then the new rows are written; the exclusion constraint checks the result.
    await tx.update(bookingItems).set({ blocksTime: false }).where(eq(bookingItems.bookingId, b.booking.id));
    for (const [position, a] of slot.assignments.entries()) {
      await tx
        .update(bookingItems)
        .set({ staffId: a.staffId, staffName: staffNames.get(a.staffId)!, startsAt: new Date(a.start), endsAt: new Date(a.end), blockedUntil: new Date(a.blockedUntil), blocksTime: true })
        .where(and(eq(bookingItems.bookingId, b.booking.id), eq(bookingItems.position, position)));
    }
    await tx
      .update(bookings)
      .set({ startsAt, endsAt, reminderQueuedAt: null, version: sql`${bookings.version} + 1` })
      .where(eq(bookings.id, b.booking.id));
    await this.event(tx, b.booking.id, actor, 'rescheduled', { from: b.booking.startsAt.toISOString(), to: startsAt.toISOString() });

    const fresh = await loadBooking(tx, b.booking.id);
    const key = `v${b.booking.version + 1}`;
    await this.outbox.enqueue(tx, [
      this.mail(fresh, `booking.rescheduled.customer.${key}`, fresh.customer.email, templates.rescheduled(snapshotOf(fresh), 'customer')),
      this.mail(fresh, `booking.rescheduled.salon.${key}`, fresh.salon.email, templates.rescheduled(snapshotOf(fresh), 'salon')),
    ]);
    const oldDate = zonedParts(b.booking.startsAt, b.salon.timezone).date;
    if (oldDate !== zonedParts(startsAt, b.salon.timezone).date) await this.waitlist.notifyOpenings(tx, b.salon.id, [oldDate]);
  }

  private async setStatus(tx: Executor, b: LoadedBooking, status: 'completed' | 'no_show') {
    await tx.update(bookings).set({ status, version: sql`${bookings.version} + 1` }).where(eq(bookings.id, b.booking.id));
  }

  /**
   * Serialises booking writes per professional with transaction-scoped
   * advisory locks. Ids are sorted so two transactions always lock in the
   * same order and can never deadlock.
   */
  private async lockStaff(tx: Executor, staffIds: string[]) {
    for (const id of [...new Set(staffIds)].sort()) {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'staff:' + id}, 0))`);
    }
  }

  /** A customer cannot be in two appointments at once (even at different salons). */
  private async assertCustomerFree(tx: Executor, customerId: string, startsAt: Date, endsAt: Date, ignoreBookingId?: string) {
    const [clash] = await tx
      .select({ reference: bookings.reference })
      .from(bookings)
      .where(and(
        eq(bookings.customerId, customerId), eq(bookings.status, 'confirmed'), lt(bookings.startsAt, endsAt), gt(bookings.endsAt, startsAt),
        ignoreBookingId ? ne(bookings.id, ignoreBookingId) : undefined,
      ))
      .limit(1);
    if (clash) throw new ConflictException(`You already have an appointment at that time (${clash.reference}).`);
  }

  private assertOwner(b: LoadedBooking, user: AuthUser) {
    if (b.booking.customerId !== user.id) throw new NotFoundException('Booking not found.');
  }

  private assertSalon(b: LoadedBooking, access: SalonAccess) {
    if (b.booking.salonId !== access.salonId) throw new NotFoundException('Booking not found.');
    if (access.role === 'staff' && access.staffId && !b.items.some((i) => i.staffId === access.staffId)) {
      throw new ForbiddenException('Staff can only update their own appointments.');
    }
  }

  private assertConfirmed(b: LoadedBooking) {
    if (b.booking.status !== 'confirmed') throw new ConflictException(`This booking is already ${b.booking.status.replace('_', '-')}.`);
  }

  private event(tx: Executor, bookingId: string, actor: Partial<Actor> & { role: string }, type: string, details: Record<string, unknown>) {
    return tx.insert(bookingEvents).values({ bookingId, type, actorId: actor.id ?? null, actorRole: actor.role, details });
  }

  private mail(b: LoadedBooking, topic: string, recipient: string, email: ReturnType<typeof templates.reminder>) {
    return { topic, dedupeKey: `${topic}:${b.booking.id}`, recipient, email, salonId: b.salon.id, bookingId: b.booking.id };
  }

  private async byIdempotencyKey(customerId: string, key: string) {
    const [row] = await this.db.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.customerId, customerId), eq(bookings.idempotencyKey, key)));
    return row ? this.detail(row.id) : null;
  }

  private async itemsFor(bookingIds: string[]) {
    const map = new Map<string, (typeof bookingItems.$inferSelect)[]>();
    if (!bookingIds.length) return map;
    const rows = await this.db.select().from(bookingItems).where(inArray(bookingItems.bookingId, bookingIds)).orderBy(asc(bookingItems.position));
    for (const r of rows) map.set(r.bookingId, [...(map.get(r.bookingId) ?? []), r]);
    return map;
  }

  /** Used by the reminder job. */
  async queueReminders(windowStart: Date, windowEnd: Date) {
    const due = await this.db
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.status, 'confirmed'), sql`${bookings.reminderQueuedAt} is null`, gte(bookings.startsAt, windowStart), lt(bookings.startsAt, windowEnd)));
    for (const { id } of due) {
      await this.db.transaction(async (tx) => {
        const b = await loadBooking(tx, id);
        await this.outbox.enqueue(tx, [{ ...this.mail(b, 'booking.reminder', b.customer.email, templates.reminder(snapshotOf(b))), dedupeKey: `booking.reminder:${id}:${b.booking.startsAt.toISOString()}` }]);
        await tx.update(bookings).set({ reminderQueuedAt: new Date() }).where(eq(bookings.id, id));
      });
    }
    return due.length;
  }
}

export const reminderWindow = (now = new Date()) => ({ start: addMinutes(now, 23 * 60), end: addMinutes(now, 25 * 60) });
