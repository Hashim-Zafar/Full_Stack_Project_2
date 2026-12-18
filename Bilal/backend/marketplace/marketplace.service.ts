import { Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { type Database, InjectDb } from '../../../shared/db/database';
import { categories, salonHours, salons, services } from '../../../Shahab/backend/salons/salon.schema';
import { staff, staffServices } from '../../../Shahab/backend/team/team.schema';
import { favorites, reviews } from '../engagement/engagement.schema';
import { profiles } from '../identity/identity.schema';

export type SalonSearch = {
  q?: string;
  category?: string;
  city?: string;
  minRating?: number;
  sort: 'recommended' | 'rating' | 'price' | 'newest';
  page: number;
  pageSize: number;
};

/**
 * "Recommended" ranking uses a Bayesian average: a salon with 2 five-star
 * reviews should not outrank one with 200 reviews averaging 4.8. We blend each
 * salon's rating with a prior of 4.0 weighted as 5 reviews.
 */
const bayesian = sql`((${salons.ratingAverage} * ${salons.ratingCount}) + 4.0 * 5) / (${salons.ratingCount} + 5)`;

/** Customer-facing discovery. Only published salons and active services are ever returned. */
@Injectable()
export class MarketplaceService {
  constructor(@InjectDb() private readonly db: Database) {}

  async search(input: SalonSearch, userId?: string) {
    const term = input.q?.trim() ? `%${input.q.trim().replace(/[%_\\]/g, '')}%` : null;
    const serviceStats = this.db
      .select({
        salonId: services.salonId,
        minPrice: sql<number>`min(${services.price})`.as('min_price'),
        serviceCount: sql<number>`count(*)::int`.as('service_count'),
        categorySlugs: sql<string[]>`array_agg(distinct ${categories.slug})`.as('category_slugs'),
        categoryNames: sql<string[]>`array_agg(distinct ${categories.name})`.as('category_names'),
      })
      .from(services)
      .innerJoin(categories, eq(categories.id, services.categoryId))
      .where(eq(services.isActive, true))
      .groupBy(services.salonId)
      .as('stats');

    const where = and(
      eq(salons.status, 'published'),
      input.city ? sql`lower(${salons.city}) = lower(${input.city})` : undefined,
      input.minRating ? sql`${salons.ratingAverage} >= ${input.minRating}` : undefined,
      input.category ? sql`${input.category} = any(${serviceStats.categorySlugs})` : undefined,
      term
        ? sql`(${salons.name} ilike ${term} or ${salons.tagline} ilike ${term} or ${salons.area} ilike ${term} or ${salons.city} ilike ${term}
              or exists (select 1 from ${services} s where s.salon_id = ${salons.id} and s.is_active and s.name ilike ${term}))`
        : undefined,
    );

    const order = {
      recommended: [desc(bayesian), asc(salons.name)],
      rating: [desc(salons.ratingAverage), desc(salons.ratingCount)],
      price: [asc(serviceStats.minPrice), asc(salons.name)],
      newest: [desc(salons.createdAt)],
    }[input.sort];

    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select({
          id: salons.id, slug: salons.slug, name: salons.name, tagline: salons.tagline, city: salons.city, area: salons.area,
          accentColor: salons.accentColor, coverImageUrl: salons.coverImageUrl, ratingAverage: salons.ratingAverage, ratingCount: salons.ratingCount,
          currency: salons.currency, minPrice: serviceStats.minPrice, serviceCount: serviceStats.serviceCount, categories: serviceStats.categoryNames,
          isFavorite: userId
            ? sql<boolean>`exists (select 1 from ${favorites} f where f.salon_id = ${salons.id} and f.customer_id = ${userId})`
            : sql<boolean>`false`,
        })
        .from(salons)
        .innerJoin(serviceStats, eq(serviceStats.salonId, salons.id))
        .where(where)
        .orderBy(...order)
        .limit(input.pageSize)
        .offset((input.page - 1) * input.pageSize),
      this.db.select({ total: sql<number>`count(*)::int` }).from(salons).innerJoin(serviceStats, eq(serviceStats.salonId, salons.id)).where(where),
    ]);
    return { items: rows, total, page: input.page, pageSize: input.pageSize, pages: Math.ceil(total / input.pageSize) };
  }

  async salonPage(slug: string, userId?: string) {
    const [salon] = await this.db.select().from(salons).where(and(eq(salons.slug, slug), eq(salons.status, 'published')));
    if (!salon) throw new NotFoundException('Salon not found.');

    const [hours, menu, team, skills, distribution, favorite] = await Promise.all([
      this.db.select().from(salonHours).where(eq(salonHours.salonId, salon.id)).orderBy(asc(salonHours.weekday)),
      this.db
        .select({ service: services, categoryName: categories.name, categorySlug: categories.slug, categoryOrder: categories.sortOrder })
        .from(services)
        .innerJoin(categories, eq(categories.id, services.categoryId))
        .where(and(eq(services.salonId, salon.id), eq(services.isActive, true)))
        .orderBy(asc(categories.sortOrder), asc(services.sortOrder), asc(services.name)),
      this.db.select().from(staff).where(and(eq(staff.salonId, salon.id), eq(staff.isActive, true))).orderBy(asc(staff.sortOrder), asc(staff.name)),
      this.db.select().from(staffServices).where(eq(staffServices.salonId, salon.id)),
      this.db.select({ rating: reviews.rating, count: sql<number>`count(*)::int` }).from(reviews).where(eq(reviews.salonId, salon.id)).groupBy(reviews.rating),
      userId ? this.db.select().from(favorites).where(and(eq(favorites.salonId, salon.id), eq(favorites.customerId, userId))) : Promise.resolve([]),
    ]);

    const activeStaff = new Set(team.map((t) => t.id));
    const groups = new Map<string, { slug: string; name: string; services: unknown[] }>();
    for (const row of menu) {
      const staffIds = skills.filter((s) => s.serviceId === row.service.id && activeStaff.has(s.staffId)).map((s) => s.staffId);
      if (!staffIds.length) continue; // nobody can perform it right now
      const group = groups.get(row.categorySlug) ?? { slug: row.categorySlug, name: row.categoryName, services: [] };
      const { id, name, description, durationMinutes, price } = row.service;
      group.services.push({ id, name, description, durationMinutes, price, staffIds });
      groups.set(row.categorySlug, group);
    }

    return {
      salon: {
        id: salon.id, slug: salon.slug, name: salon.name, tagline: salon.tagline, description: salon.description, phone: salon.phone, email: salon.email,
        addressLine: salon.addressLine, area: salon.area, city: salon.city, timezone: salon.timezone, currency: salon.currency, accentColor: salon.accentColor,
        coverImageUrl: salon.coverImageUrl, ratingAverage: salon.ratingAverage, ratingCount: salon.ratingCount,
        cancellationNoticeHours: salon.cancellationNoticeHours, maxAdvanceDays: salon.maxAdvanceDays,
      },
      hours,
      categories: [...groups.values()],
      team: team.map((t) => ({ id: t.id, name: t.name, title: t.title, bio: t.bio, color: t.color, serviceIds: skills.filter((s) => s.staffId === t.id).map((s) => s.serviceId) })),
      ratingDistribution: [5, 4, 3, 2, 1].map((rating) => ({ rating, count: distribution.find((d) => d.rating === rating)?.count ?? 0 })),
      isFavorite: favorite.length > 0,
    };
  }

  async reviews(slug: string, page: number) {
    const [salon] = await this.db.select({ id: salons.id }).from(salons).where(eq(salons.slug, slug));
    if (!salon) throw new NotFoundException('Salon not found.');
    const pageSize = 10;
    return this.db
      .select({
        id: reviews.id, rating: reviews.rating, comment: reviews.comment, reply: reviews.reply, repliedAt: reviews.repliedAt, createdAt: reviews.createdAt,
        // Show first name + initial only, to protect reviewers' privacy.
        author: sql<string>`split_part(${profiles.fullName}, ' ', 1) || coalesce(' ' || left(nullif(split_part(${profiles.fullName}, ' ', 2), ''), 1) || '.', '')`,
      })
      .from(reviews)
      .innerJoin(profiles, eq(profiles.id, reviews.customerId))
      .where(eq(reviews.salonId, salon.id))
      .orderBy(desc(reviews.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
  }

  categoriesWithCounts() {
    return this.db
      .select({
        id: categories.id, slug: categories.slug, name: categories.name, description: categories.description, icon: categories.icon,
        salonCount: sql<number>`(select count(distinct s.salon_id)::int from ${services} s join ${salons} sa on sa.id = s.salon_id
                                 where s.category_id = ${categories.id} and s.is_active and sa.status = 'published')`,
      })
      .from(categories)
      .orderBy(asc(categories.sortOrder));
  }

  cities() {
    return this.db
      .select({ city: salons.city, salonCount: sql<number>`count(*)::int` })
      .from(salons)
      .where(eq(salons.status, 'published'))
      .groupBy(salons.city)
      .orderBy(desc(sql`count(*)`));
  }
}
