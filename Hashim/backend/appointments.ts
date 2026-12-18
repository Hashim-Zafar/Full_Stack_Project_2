import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { eq, and, ne, desc } from 'drizzle-orm';
import { z } from 'zod';
import { AuthGuard, Identity, CurrentUser, requireProfile } from '../../Bilal/backend/auth/auth';
import { Database, InjectDb } from '../../shared/db/database';
import { salons, bookings, reviews } from '../../shared/db/schema';
import { localTime } from '../../shared/model';
import { parse, idSchema } from '../../shared/validation';
import { schedule } from './availability';
import { notify } from './mail';
const selection = z.object({
  salon: idSchema,
  date: z.iso
    .date()
    .refine(
      (d) => d >= localTime().date && d <= localTime(Date.now() + 90 * 86400000).date,
      'Choose a date in the next 90 days',
    ),
  items: z
    .array(z.object({ service: idSchema, staff: idSchema }))
    .min(1)
    .max(10),
});
const order = selection.extend({
  start: z.int().min(0).max(1439),
  version: idSchema,
  move: idSchema.optional(),
});
async function calendar(
  db: Database,
  input: z.infer<typeof selection>,
  lock = false,
  exclude?: string,
) {
  const query = db.select().from(salons).where(eq(salons.id, input.salon));
  // Every calendar writer locks the same salon before reading the day's reservations.
  const [shop] = await (lock ? query.for('update') : query);
  if (!shop) throw new NotFoundException();
  const rows = await db
    .select()
    .from(bookings)
    .where(
      and(
        eq(bookings.salon, input.salon),
        eq(bookings.date, input.date),
        ne(bookings.status, 'cancelled'),
      ),
    );
  const busy = rows.filter((x) => x.id !== exclude).flatMap((x) => x.segments);
  return { shop, at: (start: number) => schedule(shop.data, input.date, input.items, start, busy) };
}
@Controller('appointments')
export class Appointments {
  constructor(@InjectDb() private db: Database) {}
  @Post('slots') async slots(@Body() raw: unknown) {
    const input = parse(selection, raw);
    // Public searches always count every existing booking.
    const { at } = await calendar(this.db, input);
    return Array.from({ length: 96 }, (_, i) => i * 15).filter(at);
  }
  @UseGuards(AuthGuard) @Post('move-slots') async moveSlots(
    @CurrentUser() u: Identity,
    @Body() raw: unknown,
  ) {
    const input = parse(selection.extend({ move: idSchema }), raw);
    const [visit] = await this.db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.customer, u.id),
          eq(bookings.id, input.move),
          eq(bookings.salon, input.salon),
        ),
      );
    if (!visit || visit.status !== 'confirmed') throw new NotFoundException();
    const { at } = await calendar(this.db, input, false, visit.id);
    return Array.from({ length: 96 }, (_, i) => i * 15).filter(at);
  }
  @UseGuards(AuthGuard) @Get() async mine(@CurrentUser() u: Identity) {
    return this.db
      .select({ visit: bookings, title: salons.data, review: reviews })
      .from(bookings)
      .innerJoin(salons, eq(bookings.salon, salons.id))
      .leftJoin(reviews, eq(reviews.booking, bookings.id))
      .where(eq(bookings.customer, u.id))
      .orderBy(desc(bookings.date))
      .then((rows) =>
        rows.map(({ visit, title, review }) => ({
          ...visit,
          title: title.name,
          location: title.address,
          review,
        })),
      );
  }
  @UseGuards(AuthGuard) @Post() async book(@CurrentUser() u: Identity, @Body() raw: unknown) {
    const profile = requireProfile(u, 'customer'),
      input = parse(order, raw);
    return this.db.transaction(async (tx) => {
      const { shop, at } = await calendar(tx, input, true, input.move);
      const segments = at(input.start);
      if (!segments || shop.version !== input.version)
        throw new ConflictException(
          'Availability or prices changed. Refresh the salon and choose again.',
        );
      if (input.move) {
        const [old] = await tx
          .select()
          .from(bookings)
          .where(
            and(
              eq(bookings.customer, u.id),
              eq(bookings.id, input.move),
              eq(bookings.salon, input.salon),
            ),
          )
          .for('update');
        const now = localTime();
        if (!old) throw new NotFoundException();
        if (
          old.status !== 'confirmed' ||
          old.date < now.date ||
          (old.date === now.date && old.segments[0].start <= now.minute)
        )
          throw new ConflictException('Only upcoming visits can be moved.');
        const [moved] = await tx
          .update(bookings)
          .set({ date: input.date, segments })
          .where(eq(bookings.id, old.id))
          .returning();
        await notify(tx, moved, shop, 'Appointment rescheduled');
        return moved;
      }
      const [b] = await tx
        .insert(bookings)
        .values({
          customer: u.id,
          email: u.email,
          name: profile.name,
          salon: shop.id,
          date: input.date,
          segments,
        })
        .returning();
      await notify(tx, b, shop, 'Appointment confirmed');
      return b;
    });
  }
  @UseGuards(AuthGuard) @Post(':id/status') async change(
    @Param('id') id: string,
    @Body() raw: unknown,
    @CurrentUser() u: Identity,
  ) {
    const change = parse(
      z.discriminatedUnion('status', [
        z.object({ status: z.literal('cancelled'), reason: z.string().trim().min(2).max(300) }),
        z.object({ status: z.literal('completed') }),
      ]),
      raw,
    );
    return this.db.transaction(async (tx) => {
      const [target] = await tx
        .select({ salon: bookings.salon })
        .from(bookings)
        .where(eq(bookings.id, parse(idSchema, id)));
      if (!target) throw new NotFoundException();
      // Match the salon-first lock order used for moving a visit.
      const [s] = await tx.select().from(salons).where(eq(salons.id, target.salon)).for('update');
      const [current] = await tx.select().from(bookings).where(eq(bookings.id, id)).for('update');
      const row = { b: current, s };
      const owner = row.s.owner === u.id;
      if (!owner && (row.b.customer !== u.id || change.status === 'completed'))
        throw new NotFoundException();
      const now = localTime(),
        end = row.b.segments.at(-1)!.end;
      const finished = row.b.date < now.date || (row.b.date === now.date && end <= now.minute);
      if (row.b.status !== 'confirmed' || finished !== (change.status === 'completed'))
        throw new ConflictException(
          'Only upcoming visits can be cancelled. Complete visits after their end time.',
        );
      const [b] = await tx.update(bookings).set(change).where(eq(bookings.id, id)).returning();
      if (change.status === 'cancelled') await notify(tx, b, row.s, 'Appointment cancelled', owner);
      return b;
    });
  }
}
