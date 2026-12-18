import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { MarketplaceService } from '../marketplace/marketplace.service';

/**
 * Read-only tools the model may call. They go through MarketplaceService, so
 * the model can only ever see PUBLIC data (published salons, active services).
 * It has no tool that writes anything or reads private customer data.
 */
export const ASSISTANT_TOOLS: Anthropic.Tool[] = [
  {
    name: 'search_salons',
    description: 'Search published salons on Velora. Use for any recommendation or "where can I get X" question.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Free text such as a service ("keratin") or salon name' },
        category: { type: 'string', enum: ['hair', 'nails', 'barber', 'skin', 'massage', 'makeup', 'brows-lashes', 'hair-removal', 'spa'] },
        city: { type: 'string', description: 'City name, e.g. Islamabad, Lahore, Karachi, Rawalpindi' },
        sort: { type: 'string', enum: ['recommended', 'rating', 'price'] },
      },
    },
  },
  {
    name: 'get_salon_details',
    description: 'Get the services with prices and durations, team, opening hours and rating of one salon by its slug.',
    input_schema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] },
  },
];

const searchInput = z.object({
  query: z.string().max(100).optional(),
  category: z.string().max(40).optional(),
  city: z.string().max(60).optional(),
  sort: z.enum(['recommended', 'rating', 'price']).optional(),
});

export type SalonSuggestion = { slug: string; name: string; city: string; area: string; ratingAverage: number; ratingCount: number; minPrice: number };

export async function runTool(marketplace: MarketplaceService, name: string, input: unknown, found: SalonSuggestion[]) {
  if (name === 'search_salons') {
    const q = searchInput.parse(input);
    const { items } = await marketplace.search({ q: q.query, category: q.category, city: q.city, sort: q.sort ?? 'recommended', page: 1, pageSize: 5 });
    const results = items.map((s) => ({ slug: s.slug, name: s.name, city: s.city, area: s.area, ratingAverage: s.ratingAverage, ratingCount: s.ratingCount, minPrice: s.minPrice }));
    found.push(...results);
    return results.length ? results.map((s) => ({ ...s, categories: items.find((i) => i.slug === s.slug)?.categories, priceFrom: `PKR ${s.minPrice}` })) : { results: [], note: 'No matching salons.' };
  }
  if (name === 'get_salon_details') {
    const { slug } = z.object({ slug: z.string().max(80) }).parse(input);
    const page = await marketplace.salonPage(slug).catch(() => null);
    if (!page) return { error: 'Salon not found' };
    return {
      name: page.salon.name, slug: page.salon.slug, city: page.salon.city, area: page.salon.area, address: page.salon.addressLine,
      rating: `${page.salon.ratingAverage} (${page.salon.ratingCount} reviews)`, cancellationNoticeHours: page.salon.cancellationNoticeHours,
      hours: page.hours.map((h) => ({ weekday: h.weekday, opens: h.opensAt, closes: h.closesAt, note: 'minutes after midnight; weekday 0 = Sunday' })),
      services: page.categories.flatMap((c) => (c.services as { name: string; price: number; durationMinutes: number }[]).map((s) => ({ category: c.name, name: s.name, price: s.price, minutes: s.durationMinutes }))),
      team: page.team.map((t) => `${t.name} (${t.title})`),
    };
  }
  return { error: 'Unknown tool' };
}
