import { Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, gte, lt, sql } from 'drizzle-orm';
import { type Database, InjectDb } from '../../../shared/db/database';
import { addDays, todayIn, weekdayOf, zonedTimeToUtc } from '../../../shared/time/zoned-time';
import { bookingItems, bookings } from '../../../Hashim/backend/bookings/booking.schema';
import { salons } from '../salons/salon.schema';
import { staff, timeOff, weeklyShifts } from '../team/team.schema';

/** Business dashboard numbers, computed with SQL aggregates over a date range. */
@Injectable()
export class AnalyticsService {
  constructor(@InjectDb() private readonly db: Database) {}

  async overview(salonId: string, days: number) {
    const [salon] = await this.db.select().from(salons).where(eq(salons.id, salonId));
    if (!salon) throw new NotFoundException('Salon not found.');
    const tz = salon.timezone;
    const today = todayIn(tz);
    const fromDate = addDays(today, -(days - 1));
    const from = zonedTimeToUtc(fromDate, 0, tz);
    const to = zonedTimeToUtc(addDays(today, 1), 0, tz);
    const inRange = and(eq(bookings.salonId, salonId), gte(bookings.startsAt, from), lt(bookings.startsAt, to));

    const [totals] = await this.db
      .select({
        bookings: sql<number>`count(*)::int`,
        completed: sql<number>`count(*) filter (where ${bookings.status} = 'completed')::int`,
        cancelled: sql<number>`count(*) filter (where ${bookings.status} = 'cancelled')::int`,
        noShows: sql<number>`count(*) filter (where ${bookings.status} = 'no_show')::int`,
        revenue: sql<number>`coalesce(sum(${bookings.totalPrice}) filter (where ${bookings.status} = 'completed'), 0)::int`,
        clients: sql<number>`count(distinct ${bookings.customerId})::int`,
      })
      .from(bookings)
      .where(inRange);

    const [upcoming] = await this.db
      .select({
        bookings: sql<number>`count(*)::int`,
        expectedRevenue: sql<number>`coalesce(sum(${bookings.totalPrice}), 0)::int`,
      })
      .from(bookings)
      .where(and(eq(bookings.salonId, salonId), eq(bookings.status, 'confirmed'), gte(bookings.startsAt, new Date()), lt(bookings.startsAt, zonedTimeToUtc(addDays(today, 8), 0, tz))));

    const [newClients] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(
        this.db
          .select({ customerId: bookings.customerId, first: sql`min(${bookings.startsAt})`.as('first') })
          .from(bookings)
          .where(eq(bookings.salonId, salonId))
          .groupBy(bookings.customerId)
          .as('firsts'),
      )
      .where(sql`first >= ${from} and first < ${to}`);

    const localDay = sql<string>`to_char(${bookings.startsAt} at time zone ${tz}, 'YYYY-MM-DD')`;
    const daily = await this.db
      .select({
        date: localDay,
        bookings: sql<number>`count(*) filter (where ${bookings.status} <> 'cancelled')::int`,
        revenue: sql<number>`coalesce(sum(${bookings.totalPrice}) filter (where ${bookings.status} = 'completed'), 0)::int`,
      })
      .from(bookings)
      .where(inRange)
      .groupBy(sql`1`); // group by the first select column (the parameterised local-day expression)
    const dailyMap = new Map(daily.map((d) => [d.date, d]));
    const series = Array.from({ length: days }, (_, i) => {
      const date = addDays(fromDate, i);
      return { date, bookings: dailyMap.get(date)?.bookings ?? 0, revenue: dailyMap.get(date)?.revenue ?? 0 };
    });

    const topServices = await this.db
      .select({
        serviceId: bookingItems.serviceId,
        name: bookingItems.serviceName,
        count: sql<number>`count(*)::int`,
        revenue: sql<number>`coalesce(sum(${bookingItems.price}) filter (where ${bookings.status} = 'completed'), 0)::int`,
      })
      .from(bookingItems)
      .innerJoin(bookings, eq(bookings.id, bookingItems.bookingId))
      .where(and(inRange, sql`${bookings.status} <> 'cancelled'`))
      .groupBy(bookingItems.serviceId, bookingItems.serviceName)
      .orderBy(sql`count(*) desc`)
      .limit(5);

    return {
      range: { from: fromDate, to: today, days },
      currency: salon.currency,
      totals: {
        ...totals,
        cancellationRate: totals.bookings ? totals.cancelled / totals.bookings : 0,
        noShowRate: totals.bookings ? totals.noShows / totals.bookings : 0,
        averageTicket: totals.completed ? Math.round(totals.revenue / totals.completed) : 0,
        newClients: newClients.count,
        returningClients: Math.max(0, totals.clients - newClients.count),
      },
      upcoming,
      rating: { average: salon.ratingAverage, count: salon.ratingCount },
      series,
      topServices,
      staff: await this.staffUtilisation(salonId, tz, fromDate, days, from, to),
    };
  }

  /** Utilisation = minutes booked ÷ minutes scheduled (weekly shifts minus leave) per professional. */
  private async staffUtilisation(salonId: string, tz: string, fromDate: string, days: number, from: Date, to: Date) {
    const [members, shifts, leave, booked] = await Promise.all([
      this.db.select({ id: staff.id, name: staff.name, color: staff.color }).from(staff).where(and(eq(staff.salonId, salonId), eq(staff.isActive, true))),
      this.db.select().from(weeklyShifts).where(eq(weeklyShifts.salonId, salonId)),
      this.db.select().from(timeOff).where(and(eq(timeOff.salonId, salonId), lt(timeOff.startsAt, to), sql`${timeOff.endsAt} > ${from}`)),
      this.db
        .select({
          staffId: bookingItems.staffId,
          minutes: sql<number>`coalesce(sum(${bookingItems.durationMinutes}), 0)::int`,
          appointments: sql<number>`count(*)::int`,
          revenue: sql<number>`coalesce(sum(${bookingItems.price}) filter (where ${bookings.status} = 'completed'), 0)::int`,
        })
        .from(bookingItems)
        .innerJoin(bookings, eq(bookings.id, bookingItems.bookingId))
        .where(and(eq(bookings.salonId, salonId), gte(bookingItems.startsAt, from), lt(bookingItems.startsAt, to), sql`${bookings.status} <> 'cancelled'`))
        .groupBy(bookingItems.staffId),
    ]);

    return members.map((m) => {
      let scheduled = 0;
      for (let i = 0; i < days; i++) {
        const date = addDays(fromDate, i);
        const weekday = weekdayOf(date);
        for (const s of shifts.filter((x) => x.staffId === m.id && x.weekday === weekday)) {
          const start = zonedTimeToUtc(date, s.startMinute, tz).getTime();
          const end = zonedTimeToUtc(date, s.endMinute, tz).getTime();
          const onLeave = leave
            .filter((l) => l.staffId === m.id)
            .reduce((sum, l) => sum + Math.max(0, Math.min(end, l.endsAt.getTime()) - Math.max(start, l.startsAt.getTime())), 0);
          scheduled += (end - start - onLeave) / 60_000;
        }
      }
      const b = booked.find((x) => x.staffId === m.id);
      return {
        ...m,
        scheduledMinutes: Math.round(scheduled),
        bookedMinutes: b?.minutes ?? 0,
        appointments: b?.appointments ?? 0,
        revenue: b?.revenue ?? 0,
        utilisation: scheduled ? Math.min(1, (b?.minutes ?? 0) / scheduled) : 0,
      };
    });
  }
}
