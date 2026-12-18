import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { type Database, type Executor, InjectDb } from '../../../shared/db/database';
import { salonMembers } from '../../../Bilal/backend/identity/identity.schema';
import type { AuthUser, SalonAccess } from '../../../Bilal/backend/identity/identity.types';
import { staff, staffServices, weeklyShifts } from '../team/team.schema';
import type { CreateSalonInput, UpdateSalonInput } from './salon.dto';
import { salonHours, salons, services } from './salon.schema';

export const slugify = (value: string) =>
  value.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_-]+/g, '-').slice(0, 60) || 'salon';

/** Salon onboarding, profile, opening hours and the publish workflow. */
@Injectable()
export class SalonsService {
  constructor(@InjectDb() private readonly db: Database) {}

  /** Self-service registration: creates a draft salon and makes the caller its owner. */
  async create(user: AuthUser, input: CreateSalonInput) {
    const { hours, ...profile } = input;
    return this.db.transaction(async (tx) => {
      const slug = await this.uniqueSlug(tx, slugify(`${profile.name} ${profile.area || profile.city}`));
      const [salon] = await tx.insert(salons).values({ ...profile, slug, status: 'draft' }).returning();
      await tx.insert(salonMembers).values({ salonId: salon.id, userId: user.id, email: user.email, role: 'owner' });
      if (hours.length) await tx.insert(salonHours).values(hours.map((h) => ({ ...h, salonId: salon.id })));
      return salon;
    });
  }

  async get(salonId: string) {
    const [salon] = await this.db.select().from(salons).where(eq(salons.id, salonId));
    if (!salon) throw new NotFoundException('Salon not found.');
    const hours = await this.db.select().from(salonHours).where(eq(salonHours.salonId, salonId)).orderBy(asc(salonHours.weekday));
    return { ...salon, hours };
  }

  async update(access: SalonAccess, input: UpdateSalonInput) {
    const [salon] = await this.db.update(salons).set(input).where(eq(salons.id, access.salonId)).returning();
    return salon;
  }

  /**
   * Replaces the weekly opening hours. Rejected when an existing staff shift
   * would fall outside the new hours, so the two never disagree.
   */
  async setHours(access: SalonAccess, hours: { weekday: number; opensAt: number; closesAt: number }[]) {
    return this.db.transaction(async (tx) => {
      const shifts = await tx.select().from(weeklyShifts).where(eq(weeklyShifts.salonId, access.salonId));
      const byDay = new Map(hours.map((h) => [h.weekday, h]));
      const outside = shifts.filter((s) => {
        const day = byDay.get(s.weekday);
        return !day || s.startMinute < day.opensAt || s.endMinute > day.closesAt;
      });
      if (outside.length) {
        throw new ConflictException({
          message: `${outside.length} staff shift(s) fall outside these hours. Adjust the team schedule first.`,
          shiftIds: outside.map((s) => s.id),
        });
      }
      await tx.delete(salonHours).where(eq(salonHours.salonId, access.salonId));
      if (hours.length) await tx.insert(salonHours).values(hours.map((h) => ({ ...h, salonId: access.salonId })));
      return tx.select().from(salonHours).where(eq(salonHours.salonId, access.salonId)).orderBy(asc(salonHours.weekday));
    });
  }

  /** What still needs doing before the salon can go live on the marketplace. */
  async launchChecklist(salonId: string) {
    const salon = await this.get(salonId);
    const [counts] = await this.db
      .select({
        services: sql<number>`(select count(*)::int from ${services} where ${services.salonId} = ${salonId} and ${services.isActive})`,
        staff: sql<number>`(select count(*)::int from ${staff} where ${staff.salonId} = ${salonId} and ${staff.isActive})`,
        bookableStaff: sql<number>`(
          select count(distinct st.id)::int from ${staff} st
          where st.salon_id = ${salonId} and st.is_active
            and exists (select 1 from ${staffServices} ss where ss.staff_id = st.id)
            and exists (select 1 from ${weeklyShifts} ws where ws.staff_id = st.id))`,
      })
      .from(sql`(select 1) as one`);
    const items = [
      { key: 'profile', label: 'Business details and address', done: Boolean(salon.addressLine && salon.phone) },
      { key: 'hours', label: 'Opening hours', done: salon.hours.length > 0 },
      { key: 'services', label: 'At least one active service', done: counts.services > 0 },
      { key: 'team', label: 'At least one professional', done: counts.staff > 0 },
      { key: 'bookable', label: 'A professional with services and working hours', done: counts.bookableStaff > 0 },
    ];
    return { status: salon.status, ready: items.every((i) => i.done), items };
  }

  async publish(access: SalonAccess) {
    const checklist = await this.launchChecklist(access.salonId);
    if (!checklist.ready) throw new UnprocessableEntityException({ message: 'Complete the launch checklist first.', checklist });
    const [salon] = await this.db.update(salons).set({ status: 'published' }).where(eq(salons.id, access.salonId)).returning();
    return salon;
  }

  async unpublish(access: SalonAccess) {
    const [salon] = await this.db.update(salons).set({ status: 'draft' }).where(eq(salons.id, access.salonId)).returning();
    return salon;
  }

  private async uniqueSlug(tx: Executor, base: string) {
    const taken = await tx
      .select({ slug: salons.slug })
      .from(salons)
      .where(sql`${salons.slug} = ${base} or ${salons.slug} like ${base + '-%'}`);
    const used = new Set(taken.map((t) => t.slug));
    if (!used.has(base)) return base;
    for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
  }

  /** Salons the user belongs to — for the dashboard switcher. */
  mine(userId: string) {
    return this.db
      .select({ id: salons.id, name: salons.name, slug: salons.slug, status: salons.status, role: salonMembers.role })
      .from(salonMembers)
      .innerJoin(salons, eq(salons.id, salonMembers.salonId))
      .where(and(eq(salonMembers.userId, userId), eq(salonMembers.status, 'active')))
      .orderBy(asc(salons.name));
  }
}
