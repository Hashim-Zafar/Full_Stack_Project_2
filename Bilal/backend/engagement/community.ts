import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
  ConflictException,
  NotFoundException,
  Delete,
} from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { z } from 'zod';
import { AuthGuard, Identity, CurrentUser } from '../auth/auth';
import { Database, InjectDb } from '../../../shared/db/database';
import { salons, bookings, reviews, favorites } from '../../../shared/db/schema';
import { parse, idSchema } from '../../../shared/validation';
import { Assistant } from './assistant';
const comment = z.string().trim().min(2).max(800);
@Controller()
export class Community {
  constructor(
    @InjectDb() private db: Database,
    private assistant: Assistant,
  ) {}
  @Get('salons') async directory() {
    const shops = await this.db.select().from(salons);
    const ratings = await this.db
      .select({
        shop: bookings.salon,
        name: bookings.name,
        stars: reviews.stars,
        comment: reviews.comment,
        reply: reviews.reply,
      })
      .from(reviews)
      .innerJoin(bookings, eq(reviews.booking, bookings.id));
    return shops.map(({ data, id, version }) => ({
      ...data,
      id,
      version,
      team: data.team.map(({ name, id, skills }) => ({ name, id, skills })),
      reviews: ratings
        .filter((r) => r.shop === id)
        .map((r) => ({ ...r, name: r.name.split(' ')[0] })),
    }));
  }
  @UseGuards(AuthGuard) @Post('reviews/:id') async review(
    @CurrentUser() u: Identity,
    @Param('id') id: string,
    @Body() raw: unknown,
  ) {
    const [b] = await this.db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.customer, u.id),
          eq(bookings.id, parse(idSchema, id)),
          eq(bookings.status, 'completed'),
        ),
      );
    if (!b) throw new NotFoundException();
    const [row] = await this.db
      .insert(reviews)
      .values({ booking: id, ...parse(z.object({ stars: z.int().min(1).max(5), comment }), raw) })
      .onConflictDoNothing()
      .returning();
    if (!row) throw new ConflictException('Already reviewed.');
    return row;
  }
  @UseGuards(AuthGuard) @Post('reviews/:id/reply') async reply(
    @CurrentUser() u: Identity,
    @Param('id') id: string,
    @Body() raw: unknown,
  ) {
    const [b] = await this.db
      .select()
      .from(bookings)
      .innerJoin(salons, eq(bookings.salon, salons.id))
      .where(and(eq(bookings.id, parse(idSchema, id)), eq(salons.owner, u.id)));
    if (!b) throw new NotFoundException();
    const [r] = await this.db
      .update(reviews)
      .set(parse(z.object({ reply: comment }), raw))
      .where(eq(reviews.booking, id))
      .returning();
    if (!r) throw new NotFoundException();
    return r;
  }
  @UseGuards(AuthGuard) @Get('favorites') async saved(@CurrentUser() u: Identity) {
    return (await this.db.select().from(favorites).where(eq(favorites.customer, u.id))).map(
      (x) => x.salon,
    );
  }
  @UseGuards(AuthGuard) @Post('favorites/:id') async add(
    @CurrentUser() u: Identity,
    @Param('id') id: string,
  ) {
    const [s] = await this.db
      .select()
      .from(salons)
      .where(eq(salons.id, parse(idSchema, id)));
    if (!s) throw new NotFoundException();
    await this.db.insert(favorites).values({ salon: id, customer: u.id }).onConflictDoNothing();
    return true;
  }
  @UseGuards(AuthGuard) @Delete('favorites/:id') async remove(
    @CurrentUser() u: Identity,
    @Param('id') id: string,
  ) {
    await this.db
      .delete(favorites)
      .where(and(eq(favorites.salon, parse(idSchema, id)), eq(favorites.customer, u.id)));
    return true;
  }
  @Post('help') help(@Body() input: unknown) {
    return this.assistant.answer(
      parse(z.object({ question: z.string().max(160) }), input).question,
    );
  }
  @UseGuards(AuthGuard) @Post('assistant') chat(
    @Body() input: unknown,
    @CurrentUser() u: Identity,
  ) {
    return this.assistant.answer(
      parse(z.object({ question: z.string().max(160) }), input).question,
      u.id,
    );
  }
}
