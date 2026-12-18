import { BadRequestException, Injectable } from '@nestjs/common';
import { and, eq, gt, inArray, lt, ne } from 'drizzle-orm';
import { type Executor } from '../../../shared/db/database';
import { addDays, dayBounds, todayIn, weekdayOf, zonedTimeToUtc } from '../../../shared/time/zoned-time';
import { type BookingContext, SalonDirectory } from '../../../Shahab/backend/salon-directory.service';
import { bookingItems } from '../bookings/booking.schema';
import { type CartItem, type Slot, type StaffDay, findSlotAt, findSlots } from './availability.engine';

export type CartSelection = { serviceId: string; staffId: string | null };
export type AvailabilityOptions = { ignoreBookingId?: string; now?: Date; enforceWindow?: boolean };

/**
 * Loads everything the pure engine needs (shifts, leave, existing bookings)
 * from the database and turns local opening times into UTC intervals.
 */
@Injectable()
export class AvailabilityService {
  constructor(private readonly directory: SalonDirectory) {}

  async context(db: Executor, salonId: string, cart: CartSelection[], requirePublished = true) {
    if (!cart.length) throw new BadRequestException('Add at least one service.');
    const ctx = await this.directory.bookingContext(db, salonId, cart.map((c) => c.serviceId), { requirePublished });
    const items: CartItem[] = cart.map((c) => {
      const service = ctx.services.get(c.serviceId)!;
      const candidates = (ctx.staffByService.get(c.serviceId) ?? []).map((s) => s.id);
      if (c.staffId && !candidates.includes(c.staffId)) {
        throw new BadRequestException(`The selected professional does not offer ${service.name}.`);
      }
      if (!candidates.length) throw new BadRequestException(`No professional currently offers ${service.name}.`);
      return { serviceId: c.serviceId, durationMinutes: service.durationMinutes, bufferMinutes: service.bufferMinutes, candidateStaffIds: candidates, requestedStaffId: c.staffId };
    });
    return { ctx, items };
  }

  /** Bookable slots for one local date. */
  async slotsForDate(db: Executor, ctx: BookingContext, items: CartItem[], date: string, options: AvailabilityOptions = {}): Promise<Slot[]> {
    const days = await this.slotsForDates(db, ctx, items, [date], options);
    return days.get(date) ?? [];
  }

  /** The exact slot starting at `startsAt`, or null if it is not (or no longer) available. */
  async slotAt(db: Executor, ctx: BookingContext, items: CartItem[], startsAt: Date, options: AvailabilityOptions = {}) {
    const tz = ctx.salon.timezone;
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(startsAt);
    if (!this.withinWindow(ctx, date, options)) return null;
    const search = await this.buildSearch(db, ctx, items, [date], options);
    return findSlotAt(search.get(date)!, startsAt.getTime());
  }

  /** Multi-day search with a single round of queries (used for the date picker). */
  async slotsForDates(db: Executor, ctx: BookingContext, items: CartItem[], dates: string[], options: AvailabilityOptions = {}) {
    const allowed = dates.filter((d) => this.withinWindow(ctx, d, options));
    const searches = await this.buildSearch(db, ctx, items, allowed, options);
    const result = new Map<string, Slot[]>(dates.map((d) => [d, []]));
    for (const [date, search] of searches) result.set(date, findSlots(search));
    return result;
  }

  /** Customers may book from today up to the salon's maximum advance window. */
  private withinWindow(ctx: BookingContext, date: string, options: AvailabilityOptions) {
    if (options.enforceWindow === false) return true;
    const today = todayIn(ctx.salon.timezone, options.now);
    return date >= today && date <= addDays(today, ctx.salon.maxAdvanceDays);
  }

  private async buildSearch(db: Executor, ctx: BookingContext, items: CartItem[], dates: string[], options: AvailabilityOptions) {
    const searches = new Map<string, Parameters<typeof findSlots>[0]>();
    if (!dates.length) return searches;
    const tz = ctx.salon.timezone;
    const sorted = [...dates].sort();
    const rangeStart = dayBounds(sorted[0], tz).start;
    const rangeEnd = dayBounds(sorted[sorted.length - 1], tz).end;
    const staffIds = [...new Set(items.flatMap((i) => i.candidateStaffIds))];

    const [schedules, booked] = await Promise.all([
      this.directory.schedules(db, staffIds, rangeStart, rangeEnd),
      db
        .select({ staffId: bookingItems.staffId, startsAt: bookingItems.startsAt, blockedUntil: bookingItems.blockedUntil, minutes: bookingItems.durationMinutes })
        .from(bookingItems)
        .where(
          and(
            inArray(bookingItems.staffId, staffIds),
            eq(bookingItems.blocksTime, true),
            lt(bookingItems.startsAt, rangeEnd),
            gt(bookingItems.blockedUntil, rangeStart),
            options.ignoreBookingId ? ne(bookingItems.bookingId, options.ignoreBookingId) : undefined,
          ),
        ),
    ]);

    const now = options.now ?? new Date();
    const earliestStart = now.getTime() + ctx.salon.minLeadMinutes * 60_000;

    for (const date of dates) {
      const { start, end } = dayBounds(date, tz);
      const weekday = weekdayOf(date);
      const staff = new Map<string, StaffDay>();
      for (const staffId of staffIds) {
        const schedule = schedules.get(staffId)!;
        const mine = booked.filter((b) => b.staffId === staffId && b.startsAt < end && b.blockedUntil > start);
        staff.set(staffId, {
          staffId,
          working: schedule.shifts
            .filter((s) => s.weekday === weekday)
            .map((s) => ({ start: zonedTimeToUtc(date, s.startMinute, tz).getTime(), end: zonedTimeToUtc(date, s.endMinute, tz).getTime() })),
          busy: [
            ...mine.map((b) => ({ start: b.startsAt.getTime(), end: b.blockedUntil.getTime() })),
            ...schedule.timeOff.map((t) => ({ start: t.startsAt.getTime(), end: t.endsAt.getTime() })),
          ],
          loadMinutes: mine.reduce((sum, b) => sum + b.minutes, 0),
        });
      }
      searches.set(date, { dayStart: start.getTime(), dayEnd: end.getTime(), stepMinutes: ctx.salon.slotIntervalMinutes, earliestStart, items, staff });
    }
    return searches;
  }
}
