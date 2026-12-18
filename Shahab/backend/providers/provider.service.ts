import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { and, eq, ilike, or, sql, lte, gte, desc } from 'drizzle-orm';
import { z } from 'zod';
import { Database, InjectDb } from '../../../shared/db/database';
import { parse, positiveMoney, idSchema } from '../../../shared/validation';
import { providers, reviews, requests, payments } from '../../../shared/db/schema';

export const categories = ['Electricians','Tutors','Photographers','Designers','Mechanics','Home Repair','Other'] as const;
export const filtersSchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(70).optional(),
  city: z.string().trim().max(80).optional(),
  budget: z.coerce.number().int().positive().max(10_000_000).optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(['rating','price','experience']).default('rating'),
});
const profileSchema = z.object({
  name: z.string().trim().min(2).max(120), category: z.enum(categories),
  city: z.string().trim().min(2).max(80), bio: z.string().trim().min(5).max(2000),
  skills: z.array(z.string().trim().min(1).max(70)).min(1).max(15),
  rate: positiveMoney, experience: z.number().int().min(0).max(60),
  workingDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  startHour: z.number().int().min(0).max(23), endHour: z.number().int().min(1).max(24),
  active: z.boolean().default(true),
}).refine(v => v.startHour < v.endHour, { path:['endHour'], message:'End time must be after start time.' });
const reviewRating = sql<number>`coalesce((select avg("reviews"."rating") from "skillharbor"."reviews" where "reviews"."provider_id" = "providers"."id"), 0)`.mapWith(Number);
const reviewCount = sql<number>`(select count(*) from "skillharbor"."reviews" where "reviews"."provider_id" = "providers"."id")`.mapWith(Number);
const publicFields = {
  id: providers.id, name: providers.name, category: providers.category, city: providers.city,
  bio: providers.bio, skills: providers.skills, rate: providers.rate, experience: providers.experience,
  workingDays: providers.workingDays, startHour: providers.startHour, endHour: providers.endHour,
  rating: reviewRating, reviewCount,
};
@Injectable()
export class ProviderService {
  constructor(@InjectDb() private readonly db: Database) {}
  async search(query: unknown) {
    const f = parse(filtersSchema, query);
    const conditions = [eq(providers.active, true)];
    if (f.q) conditions.push(or(ilike(providers.name, '%' + f.q + '%'), ilike(providers.bio, '%' + f.q + '%'), ilike(providers.category, '%' + f.q + '%'), sql`${providers.skills}::text ilike ${'%' + f.q + '%'}`)!);
    if (f.category) conditions.push(eq(providers.category, f.category));
    if (f.city) conditions.push(ilike(providers.city, '%' + f.city + '%'));
    if (f.budget) conditions.push(lte(providers.rate, f.budget));
    if (f.rating) conditions.push(gte(reviewRating, f.rating));
    const order = f.sort === 'price' ? providers.rate : f.sort === 'experience' ? desc(providers.experience) : desc(reviewRating);
    return this.db.select(publicFields).from(providers).where(and(...conditions)).orderBy(order, desc(providers.experience), providers.id).limit(100);
  }
  async detail(id: string) {
    const [row] = await this.db.select(publicFields).from(providers).where(and(eq(providers.id, parse(idSchema,id)), eq(providers.active,true)));
    if (!row) throw new NotFoundException('Provider not found.');
    return row;
  }
  async own(userId: string) {
    const [row] = await this.db.select().from(providers).where(eq(providers.userId,userId));
    return row ?? null;
  }
  async save(userId: string, input: unknown) {
    const data = parse(profileSchema, input);
    return this.db.transaction(async tx => {
      const [existing] = await tx.select().from(providers).where(eq(providers.userId,userId)).for('update');
      if (existing) {
        const scheduleChanged = JSON.stringify(existing.workingDays) !== JSON.stringify(data.workingDays) || existing.startHour !== data.startHour || existing.endHour !== data.endHour;
        if (scheduleChanged) {
          const [future] = await tx.select({id: requests.id}).from(requests).where(and(eq(requests.providerId,existing.id),eq(requests.status,'scheduled'),gte(requests.startAt,new Date()))).limit(1);
          if (future) throw new ConflictException('Resolve upcoming appointments before changing working hours.');
        }
        const [updated] = await tx.update(providers).set(data).where(eq(providers.id, existing.id)).returning();
        return updated;
      }
      const [created] = await tx.insert(providers).values({ userId, ...data }).returning();
      return created;
    });
  }
  async stats(userId: string) {
    const profile = await this.own(userId);
    if (!profile) return { total: 0, pending: 0, scheduled: 0, completed: 0, simulatedRevenue: 0 };
    const rows = await this.db.select({status:requests.status, amount:payments.amount, payment:payments.status})
      .from(requests).leftJoin(payments,eq(requests.id,payments.requestId)).where(eq(requests.providerId,profile.id));
    return {
      total: rows.length, pending: rows.filter(r => ['requested','quoted','accepted'].includes(r.status)).length,
      scheduled: rows.filter(r => r.status === 'scheduled').length, completed: rows.filter(r => r.status === 'completed').length,
      simulatedRevenue: rows.filter(r=>r.payment==='simulated_paid').reduce((sum,r)=>sum+(r.amount??0),0),
    };
  }
}
