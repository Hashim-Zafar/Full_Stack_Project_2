import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, gt, inArray, lt } from 'drizzle-orm';
import { type Executor } from '../../shared/db/database';
import { salons, services } from './salons/salon.schema';
import { staff, staffServices, timeOff, weeklyShifts } from './team/team.schema';

export type BookableService = { id: string; name: string; durationMinutes: number; bufferMinutes: number; price: number };
export type BookableStaff = { id: string; name: string; color: string };
export type BookingContext = {
  salon: typeof salons.$inferSelect;
  services: Map<string, BookableService>;
  /** For each service id: the active professionals who can perform it. */
  staffByService: Map<string, BookableStaff[]>;
};
export type StaffSchedule = {
  shifts: { weekday: number; startMinute: number; endMinute: number }[];
  timeOff: { startsAt: Date; endsAt: Date }[];
};

/**
 * PUBLIC CONTRACT of the salon-management module.
 * The booking engine (Hashim) reads salons, services, staff and schedules
 * ONLY through this service, never by writing Shahab's tables directly.
 * Each method takes an Executor so it can run inside the caller's transaction.
 */
@Injectable()
export class SalonDirectory {
  async bookingContext(db: Executor, salonId: string, serviceIds: string[], { requirePublished = true } = {}): Promise<BookingContext> {
    const [salon] = await db.select().from(salons).where(eq(salons.id, salonId));
    if (!salon || (requirePublished && salon.status !== 'published')) throw new NotFoundException('This salon is not taking bookings.');

    const unique = [...new Set(serviceIds)];
    const rows = unique.length
      ? await db.select().from(services).where(and(eq(services.salonId, salonId), inArray(services.id, unique), eq(services.isActive, true)))
      : [];
    if (rows.length !== unique.length) throw new BadRequestException('One or more selected services are not available at this salon.');

    const links = await db
      .select({ serviceId: staffServices.serviceId, id: staff.id, name: staff.name, color: staff.color, sortOrder: staff.sortOrder })
      .from(staffServices)
      .innerJoin(staff, eq(staff.id, staffServices.staffId))
      .where(and(eq(staffServices.salonId, salonId), inArray(staffServices.serviceId, unique), eq(staff.isActive, true)))
      .orderBy(staff.sortOrder, staff.name);

    return {
      salon,
      services: new Map(rows.map((s) => [s.id, { id: s.id, name: s.name, durationMinutes: s.durationMinutes, bufferMinutes: s.bufferMinutes, price: s.price }])),
      staffByService: new Map(unique.map((id) => [id, links.filter((l) => l.serviceId === id).map(({ id: sid, name, color }) => ({ id: sid, name, color }))])),
    };
  }

  /** Weekly shifts and leave overlapping [from, to) for each requested professional. */
  async schedules(db: Executor, staffIds: string[], from: Date, to: Date): Promise<Map<string, StaffSchedule>> {
    const result = new Map<string, StaffSchedule>(staffIds.map((id) => [id, { shifts: [], timeOff: [] }]));
    if (!staffIds.length) return result;
    const [shifts, leave] = await Promise.all([
      db.select().from(weeklyShifts).where(inArray(weeklyShifts.staffId, staffIds)),
      db.select().from(timeOff).where(and(inArray(timeOff.staffId, staffIds), lt(timeOff.startsAt, to), gt(timeOff.endsAt, from))),
    ]);
    for (const s of shifts) result.get(s.staffId)?.shifts.push({ weekday: s.weekday, startMinute: s.startMinute, endMinute: s.endMinute });
    for (const l of leave) result.get(l.staffId)?.timeOff.push({ startsAt: l.startsAt, endsAt: l.endsAt });
    return result;
  }

  async staffInSalon(db: Executor, salonId: string) {
    return db.select({ id: staff.id, name: staff.name, title: staff.title, color: staff.color }).from(staff)
      .where(and(eq(staff.salonId, salonId), eq(staff.isActive, true))).orderBy(staff.sortOrder, staff.name);
  }
}
