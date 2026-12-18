import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Param,
  UseGuards,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { eq, and, desc } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { AuthGuard, Identity, CurrentUser, requireProfile } from '../../Bilal/backend/auth/auth';
import { Database, InjectDb } from '../../shared/db/database';
import { salons, bookings, reviews } from '../../shared/db/schema';
import { catalog, localTime } from '../../shared/model';
import { parse, idSchema } from '../../shared/validation';
import { onDuty } from '../../Hashim/backend/availability';

@Controller('studio')
@UseGuards(AuthGuard)
export class Studio {
  constructor(@InjectDb() private db: Database) {}
  @Get() async list(@CurrentUser() u: Identity) {
    requireProfile(u, 'provider');
    const shops = await this.db.select().from(salons).where(eq(salons.owner, u.id));
    const rows = await this.db
      .select({ visit: bookings, review: reviews })
      .from(bookings)
      .innerJoin(salons, eq(bookings.salon, salons.id))
      .leftJoin(reviews, eq(reviews.booking, bookings.id))
      .where(eq(salons.owner, u.id))
      .orderBy(desc(bookings.date));
    return shops.map((s) => ({
      ...s,
      visits: rows
        .filter((r) => r.visit.salon === s.id)
        .map((r) => ({ ...r.visit, review: r.review })),
    }));
  }
  @Post() async create(@CurrentUser() u: Identity, @Body() raw: unknown) {
    requireProfile(u, 'provider');
    const [shop] = await this.db
      .insert(salons)
      .values({ owner: u.id, email: u.email, data: parse(catalog, raw) })
      .returning();
    return shop;
  }
  @Put(':id') async save(
    @CurrentUser() u: Identity,
    @Param('id') id: string,
    @Body() raw: unknown,
  ) {
    requireProfile(u, 'provider');
    const { version, ...data } = parse(catalog.safeExtend({ version: idSchema }), raw);
    return this.db.transaction(async (tx) => {
      const [shop] = await tx
        .select()
        .from(salons)
        .where(and(eq(salons.owner, u.id), eq(salons.id, parse(idSchema, id))))
        .for('update');
      if (!shop) throw new NotFoundException();
      if (shop.version !== version)
        throw new ConflictException('Another edit was saved. Reload the dashboard.');
      const visits = await tx
        .select()
        .from(bookings)
        .where(and(eq(bookings.salon, id), eq(bookings.status, 'confirmed')));
      const now = localTime();
      for (const visit of visits) {
        if (
          visit.date < now.date ||
          (visit.date === now.date && visit.segments.at(-1)!.end <= now.minute)
        )
          continue;
        for (const segment of visit.segments) {
          const worker = data.team.find((w) => w.id === segment.staff);
          if (!worker || !onDuty(worker, visit.date, segment))
            throw new ConflictException(
              'This change conflicts with ' +
                visit.name +
                ' on ' +
                visit.date +
                '. Resolve the visit first.',
            );
        }
      }
      const [updated] = await tx
        .update(salons)
        .set({ data, version: randomUUID(), email: u.email })
        .where(eq(salons.id, id))
        .returning();
      return updated;
    });
  }
}
