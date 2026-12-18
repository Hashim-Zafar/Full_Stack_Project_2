import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { ZodPipe, uuidParam } from '../../shared/http/zod.pipe';
import { AssistantService, type ChatMessage } from './assistant/assistant.service';
import { EngagementService } from './engagement/engagement.service';
import { Authenticated, CurrentSalon, CurrentUser, OptionalAuthGuard, OptionalUser, SalonRole } from './identity/guards';
import type { AuthUser, SalonAccess } from './identity/identity.types';
import { MarketplaceService, type SalonSearch } from './marketplace/marketplace.service';

const searchSchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(40).optional(),
  city: z.string().max(80).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(['recommended', 'rating', 'price', 'newest']).default('recommended'),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});
const pageSchema = z.object({ page: z.coerce.number().int().min(1).max(500).default(1) });
const reviewSchema = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(2000).default('') });
const replySchema = z.object({ reply: z.string().trim().min(2).max(2000) });
const chatSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(1000) }))
    .min(1)
    .max(12)
    .refine((m) => m[m.length - 1].role === 'user', 'The last message must be from the user'),
});

@Controller('marketplace')
@UseGuards(OptionalAuthGuard)
export class MarketplaceController {
  constructor(private readonly marketplace: MarketplaceService) {}

  @Get('salons')
  search(@Query(new ZodPipe(searchSchema)) q: SalonSearch, @OptionalUser() user?: AuthUser) {
    return this.marketplace.search(q, user?.id);
  }

  @Get('salons/:slug')
  salon(@Param('slug') slug: string, @OptionalUser() user?: AuthUser) {
    return this.marketplace.salonPage(slug, user?.id);
  }

  @Get('salons/:slug/reviews')
  reviews(@Param('slug') slug: string, @Query(new ZodPipe(pageSchema)) q: { page: number }) {
    return this.marketplace.reviews(slug, q.page);
  }

  @Get('categories')
  categories() {
    return this.marketplace.categoriesWithCounts();
  }

  @Get('cities')
  cities() {
    return this.marketplace.cities();
  }
}

@Controller()
export class EngagementController {
  constructor(private readonly engagement: EngagementService) {}

  @Post('bookings/:bookingId/review')
  @Authenticated()
  review(@CurrentUser() user: AuthUser, @Param('bookingId', uuidParam) id: string, @Body(new ZodPipe(reviewSchema)) body: z.infer<typeof reviewSchema>) {
    return this.engagement.review(user, id, body);
  }

  @Get('me/favorites')
  @Authenticated()
  favorites(@CurrentUser() user: AuthUser) {
    return this.engagement.listFavorites(user);
  }

  @Put('me/favorites/:salonId')
  @Authenticated()
  addFavorite(@CurrentUser() user: AuthUser, @Param('salonId', uuidParam) id: string) {
    return this.engagement.addFavorite(user, id);
  }

  @Delete('me/favorites/:salonId')
  @Authenticated()
  removeFavorite(@CurrentUser() user: AuthUser, @Param('salonId', uuidParam) id: string) {
    return this.engagement.removeFavorite(user, id);
  }

  @Get('manage/salons/:salonId/reviews')
  @SalonRole('staff')
  salonReviews(@CurrentSalon() salon: SalonAccess) {
    return this.engagement.salonReviews(salon.salonId);
  }

  @Post('manage/salons/:salonId/reviews/:reviewId/reply')
  @SalonRole('manager')
  reply(@CurrentSalon() salon: SalonAccess, @Param('reviewId', uuidParam) id: string, @Body(new ZodPipe(replySchema)) body: { reply: string }) {
    return this.engagement.reply(salon, id, body.reply);
  }
}

@Controller('assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  /** Layer 1 guardrail: strict input schema + 12 requests/minute per client. */
  @Post('chat')
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  chat(@Body(new ZodPipe(chatSchema)) body: { messages: ChatMessage[] }) {
    return this.assistant.chat(body.messages);
  }
}
