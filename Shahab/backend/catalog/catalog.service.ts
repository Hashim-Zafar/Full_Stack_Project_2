import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { type Database, InjectDb } from '../../../shared/db/database';
import type { SalonAccess } from '../../../Bilal/backend/identity/identity.types';
import { bookingItems } from '../../../Hashim/backend/bookings/booking.schema';
import { categories, services } from '../salons/salon.schema';
import { staffServices } from '../team/team.schema';

export const serviceSchema = z.object({
  categoryId: z.uuid(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(600).default(''),
  durationMinutes: z.number().int().min(5).max(600).multipleOf(5, 'Duration must be a multiple of 5 minutes'),
  bufferMinutes: z.number().int().min(0).max(120).default(0),
  price: z.number().int().min(0).max(5_000_000),
  isActive: z.boolean().default(true),
  staffIds: z.array(z.uuid()).max(100).optional(),
});
export type ServiceInput = z.infer<typeof serviceSchema>;
export const updateServiceSchema = serviceSchema.partial();

/**
 * Dynamic service catalogue. Salons add their own services at runtime —
 * no code change is needed — but each must belong to a platform category.
 */
@Injectable()
export class CatalogService {
  constructor(@InjectDb() private readonly db: Database) {}

  listCategories() {
    return this.db.select().from(categories).orderBy(asc(categories.sortOrder));
  }

  async list(salonId: string) {
    const rows = await this.db
      .select({
        service: services,
        categoryName: categories.name,
        staffIds: sql<string[]>`coalesce(array_agg(${staffServices.staffId}) filter (where ${staffServices.staffId} is not null), '{}')`,
      })
      .from(services)
      .innerJoin(categories, eq(categories.id, services.categoryId))
      .leftJoin(staffServices, eq(staffServices.serviceId, services.id))
      .where(eq(services.salonId, salonId))
      .groupBy(services.id, categories.name, categories.sortOrder)
      .orderBy(asc(categories.sortOrder), asc(services.sortOrder), asc(services.name));
    return rows.map((r) => ({ ...r.service, categoryName: r.categoryName, staffIds: r.staffIds }));
  }

  async create(access: SalonAccess, input: ServiceInput) {
    const { staffIds, ...data } = input;
    await this.assertCategory(data.categoryId);
    return this.db.transaction(async (tx) => {
      const [service] = await tx.insert(services).values({ ...data, salonId: access.salonId }).returning();
      if (staffIds?.length) {
        // The composite FK rejects staff from another salon (23503 → 409).
        await tx.insert(staffServices).values(staffIds.map((staffId) => ({ salonId: access.salonId, staffId, serviceId: service.id })));
      }
      return service;
    });
  }

  async update(access: SalonAccess, serviceId: string, input: Partial<ServiceInput>) {
    await this.find(access.salonId, serviceId);
    const { staffIds, ...data } = input;
    if (data.categoryId) await this.assertCategory(data.categoryId);
    return this.db.transaction(async (tx) => {
      const [service] = Object.keys(data).length
        ? await tx.update(services).set(data).where(eq(services.id, serviceId)).returning()
        : await tx.select().from(services).where(eq(services.id, serviceId));
      if (staffIds) {
        await tx.delete(staffServices).where(eq(staffServices.serviceId, serviceId));
        if (staffIds.length) {
          await tx.insert(staffServices).values(staffIds.map((staffId) => ({ salonId: access.salonId, staffId, serviceId })));
        }
      }
      return service;
    });
  }

  /** Services that already appear in bookings are archived (history must stay intact), others are deleted. */
  async remove(access: SalonAccess, serviceId: string) {
    await this.find(access.salonId, serviceId);
    const [used] = await this.db.select({ id: bookingItems.id }).from(bookingItems).where(eq(bookingItems.serviceId, serviceId)).limit(1);
    if (used) {
      await this.db.update(services).set({ isActive: false }).where(eq(services.id, serviceId));
      return { archived: true };
    }
    await this.db.delete(services).where(eq(services.id, serviceId));
    return { deleted: true };
  }

  private async find(salonId: string, serviceId: string) {
    const [service] = await this.db.select().from(services).where(and(eq(services.id, serviceId), eq(services.salonId, salonId)));
    if (!service) throw new NotFoundException('Service not found.');
    return service;
  }

  private async assertCategory(categoryId: string) {
    const [category] = await this.db.select({ id: categories.id }).from(categories).where(eq(categories.id, categoryId));
    if (!category) throw new BadRequestException('Choose one of the platform categories.');
  }
}
