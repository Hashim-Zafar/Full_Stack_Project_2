import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, gt, inArray, lt, sql } from 'drizzle-orm';
import { type Database, type Executor, InjectDb } from '../../../shared/db/database';
import { addDays, zonedParts, zonedTimeToUtc } from '../../../shared/time/zoned-time';
import { overlaps } from '../../../shared/time/intervals';
import type { AuthUser, SalonAccess } from '../../../Bilal/backend/identity/identity.types';
import { bookingItems, bookings } from '../../../Hashim/backend/bookings/booking.schema';
import { salonHours, salons } from '../salons/salon.schema';
import type { ShiftInput, StaffInput, TimeOffInput } from './team.dto';
import { staff, staffServices, timeOff, weeklyShifts } from './team.schema';

/** Team members, their specialisations, weekly working hours and leave. */
@Injectable()
export class TeamService {
  constructor(@InjectDb() private readonly db: Database) {}

  // ------------------------------------------------------------- staff CRUD

  async list(salonId: string) {
    const [members, skills, shifts] = await Promise.all([
      this.db.select().from(staff).where(eq(staff.salonId, salonId)).orderBy(asc(staff.sortOrder), asc(staff.name)),
      this.db.select().from(staffServices).where(eq(staffServices.salonId, salonId)),
      this.db.select().from(weeklyShifts).where(eq(weeklyShifts.salonId, salonId)).orderBy(asc(weeklyShifts.weekday), asc(weeklyShifts.startMinute)),
    ]);
    return members.map((m) => ({
      ...m,
      serviceIds: skills.filter((s) => s.staffId === m.id).map((s) => s.serviceId),
      shifts: shifts.filter((s) => s.staffId === m.id).map(({ weekday, startMinute, endMinute }) => ({ weekday, startMinute, endMinute })),
    }));
  }

  async create(access: SalonAccess, input: StaffInput) {
    const { serviceIds, ...data } = input;
    return this.db.transaction(async (tx) => {
      const [member] = await tx.insert(staff).values({ ...data, salonId: access.salonId }).returning();
      if (serviceIds?.length) await this.replaceServices(tx, access.salonId, member.id, serviceIds);
      return member;
    });
  }

  async update(access: SalonAccess, staffId: string, input: Partial<StaffInput>) {
    await this.find(access.salonId, staffId);
    const { serviceIds, ...data } = input;
    return this.db.transaction(async (tx) => {
      if (data.isActive === false) await this.assertNoFutureBookings(tx, staffId, 'deactivate this professional');
      const [member] = Object.keys(data).length
        ? await tx.update(staff).set(data).where(eq(staff.id, staffId)).returning()
        : await tx.select().from(staff).where(eq(staff.id, staffId));
      if (serviceIds) await this.replaceServices(tx, access.salonId, staffId, serviceIds);
      return member;
    });
  }

  /** Professionals with booking history are deactivated instead of deleted. */
  async remove(access: SalonAccess, staffId: string) {
    await this.find(access.salonId, staffId);
    await this.assertNoFutureBookings(this.db, staffId, 'remove this professional');
    const [history] = await this.db.select({ id: bookingItems.id }).from(bookingItems).where(eq(bookingItems.staffId, staffId)).limit(1);
    if (history) {
      await this.db.update(staff).set({ isActive: false }).where(eq(staff.id, staffId));
      return { archived: true };
    }
    await this.db.delete(staff).where(eq(staff.id, staffId));
    return { deleted: true };
  }

  async setServices(access: SalonAccess, staffId: string, serviceIds: string[]) {
    await this.find(access.salonId, staffId);
    await this.db.transaction((tx) => this.replaceServices(tx, access.salonId, staffId, serviceIds));
    return { staffId, serviceIds };
  }

  private async replaceServices(tx: Executor, salonId: string, staffId: string, serviceIds: string[]) {
    await tx.delete(staffServices).where(eq(staffServices.staffId, staffId));
    const unique = [...new Set(serviceIds)];
    if (unique.length) await tx.insert(staffServices).values(unique.map((serviceId) => ({ salonId, staffId, serviceId })));
  }

  // ---------------------------------------------------------- working hours

  /**
   * Replaces a professional's weekly shifts after three checks:
   * 1. shifts on the same day do not overlap,
   * 2. every shift fits inside the salon's opening hours,
   * 3. no upcoming confirmed appointment would end up outside working hours.
   */
  async setShifts(access: SalonAccess, staffId: string, shifts: ShiftInput[]) {
    await this.find(access.salonId, staffId);
    const sorted = [...shifts].sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
    for (let i = 1; i < sorted.length; i++) {
      const [prev, cur] = [sorted[i - 1], sorted[i]];
      if (prev.weekday === cur.weekday && cur.startMinute < prev.endMinute) {
        throw new BadRequestException(`Shifts overlap on ${WEEKDAYS[cur.weekday]}.`);
      }
    }

    return this.db.transaction(async (tx) => {
      const hours = await tx.select().from(salonHours).where(eq(salonHours.salonId, access.salonId));
      const open = new Map(hours.map((h) => [h.weekday, h]));
      for (const s of sorted) {
        const day = open.get(s.weekday);
        if (!day) throw new BadRequestException(`The salon is closed on ${WEEKDAYS[s.weekday]}.`);
        if (s.startMinute < day.opensAt || s.endMinute > day.closesAt) {
          throw new BadRequestException(`A ${WEEKDAYS[s.weekday]} shift is outside opening hours.`);
        }
      }

      const { timezone } = await this.salonZone(tx, access.salonId);
      const upcoming = await this.upcomingItems(tx, staffId);
      const stranded = upcoming.filter((item) => {
        const start = zonedParts(item.startsAt, timezone);
        const end = zonedParts(item.endsAt, timezone);
        const endMinute = end.date === start.date ? end.minuteOfDay : 1440;
        return !sorted.some((s) => s.weekday === start.weekday && s.startMinute <= start.minuteOfDay && endMinute <= s.endMinute);
      });
      if (stranded.length) {
        throw new ConflictException({
          message: `${stranded.length} upcoming appointment(s) would fall outside the new hours. Reschedule or cancel them first.`,
          bookings: stranded.map((b) => ({ bookingId: b.bookingId, reference: b.reference, startsAt: b.startsAt })),
        });
      }

      await tx.delete(weeklyShifts).where(eq(weeklyShifts.staffId, staffId));
      if (sorted.length) await tx.insert(weeklyShifts).values(sorted.map((s) => ({ ...s, salonId: access.salonId, staffId })));
      return { staffId, shifts: sorted };
    });
  }

  // ------------------------------------------------------------------ leave

  async listTimeOff(salonId: string, from: string, to: string) {
    const { timezone } = await this.salonZone(this.db, salonId);
    const start = zonedTimeToUtc(from, 0, timezone);
    const end = zonedTimeToUtc(addDays(to, 1), 0, timezone);
    return this.db
      .select({ id: timeOff.id, staffId: timeOff.staffId, staffName: staff.name, startsAt: timeOff.startsAt, endsAt: timeOff.endsAt, reason: timeOff.reason })
      .from(timeOff)
      .innerJoin(staff, eq(staff.id, timeOff.staffId))
      .where(and(eq(timeOff.salonId, salonId), lt(timeOff.startsAt, end), gt(timeOff.endsAt, start)))
      .orderBy(asc(timeOff.startsAt));
  }

  /** Adds leave. Refused (409 with the list) if it would hide already-confirmed appointments. */
  async addTimeOff(access: SalonAccess, user: AuthUser, input: TimeOffInput) {
    await this.find(access.salonId, input.staffId);
    const { timezone } = await this.salonZone(this.db, access.salonId);
    const lastDate = input.endDate ?? input.startDate;
    const startsAt = zonedTimeToUtc(input.startDate, input.startMinute ?? 0, timezone);
    const endsAt = input.endMinute !== undefined ? zonedTimeToUtc(lastDate, input.endMinute, timezone) : zonedTimeToUtc(addDays(lastDate, 1), 0, timezone);
    if (endsAt <= startsAt) throw new BadRequestException('Time off must end after it starts.');

    return this.db.transaction(async (tx) => {
      // Serialise with bookings for this professional (same lock the booking engine takes).
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'staff:' + input.staffId}, 0))`);
      const conflicts = (await this.upcomingItems(tx, input.staffId, startsAt)).filter((i) =>
        overlaps({ start: startsAt.getTime(), end: endsAt.getTime() }, { start: i.startsAt.getTime(), end: i.endsAt.getTime() }),
      );
      if (conflicts.length) {
        throw new ConflictException({
          message: `This professional has ${conflicts.length} confirmed appointment(s) during that time. Cancel or move them first.`,
          bookings: conflicts.map((b) => ({ bookingId: b.bookingId, reference: b.reference, startsAt: b.startsAt })),
        });
      }
      const [row] = await tx
        .insert(timeOff)
        .values({ salonId: access.salonId, staffId: input.staffId, startsAt, endsAt, reason: input.reason, createdBy: user.id })
        .returning();
      return row;
    });
  }

  async removeTimeOff(access: SalonAccess, timeOffId: string) {
    const deleted = await this.db.delete(timeOff).where(and(eq(timeOff.id, timeOffId), eq(timeOff.salonId, access.salonId))).returning();
    if (!deleted.length) throw new NotFoundException('Time off not found.');
    return { deleted: true };
  }

  // ---------------------------------------------------------------- helpers

  private async find(salonId: string, staffId: string) {
    const [member] = await this.db.select().from(staff).where(and(eq(staff.id, staffId), eq(staff.salonId, salonId)));
    if (!member) throw new NotFoundException('Professional not found.');
    return member;
  }

  private async salonZone(tx: Executor, salonId: string) {
    const [row] = await tx.select({ timezone: salons.timezone }).from(salons).where(eq(salons.id, salonId));
    if (!row) throw new NotFoundException('Salon not found.');
    return row;
  }

  private upcomingItems(tx: Executor, staffId: string | string[], from = new Date()) {
    const ids = Array.isArray(staffId) ? staffId : [staffId];
    return tx
      .select({ bookingId: bookings.id, reference: bookings.reference, startsAt: bookingItems.startsAt, endsAt: bookingItems.endsAt })
      .from(bookingItems)
      .innerJoin(bookings, eq(bookings.id, bookingItems.bookingId))
      .where(and(inArray(bookingItems.staffId, ids), eq(bookingItems.blocksTime, true), eq(bookings.status, 'confirmed'), gt(bookingItems.endsAt, from)))
      .orderBy(asc(bookingItems.startsAt));
  }

  private async assertNoFutureBookings(tx: Executor, staffId: string, action: string) {
    const upcoming = await this.upcomingItems(tx, staffId);
    if (upcoming.length) {
      throw new ConflictException({
        message: `Cannot ${action}: ${upcoming.length} upcoming appointment(s) are assigned to them.`,
        bookings: upcoming.map((b) => ({ bookingId: b.bookingId, reference: b.reference, startsAt: b.startsAt })),
      });
    }
  }
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
