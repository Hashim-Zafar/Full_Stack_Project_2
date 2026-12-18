import type { MarketplaceService } from '../marketplace/marketplace.service';
import type { SalonSuggestion } from './assistant.tools';

/**
 * Rule-based fallback used when no ANTHROPIC_API_KEY is configured or the API
 * is down. It recognises the common intents and searches real marketplace
 * data, so the chatbot still works in demos and tests.
 */
const CATEGORY_WORDS: [string, RegExp][] = [
  ['barber', /\b(barber|fade|beard|shave|men'?s cut)\b/i],
  ['nails', /\b(nail|manicure|pedicure|gel|acrylic)\b/i],
  ['massage', /\b(massage|deep tissue|hot stone)\b/i],
  ['skin', /\b(facial|skin|peel|hydrafacial|acne)\b/i],
  ['makeup', /\b(makeup|make-up|bridal|nikkah|party glam)\b/i],
  ['brows-lashes', /\b(brow|lash|threading)\b/i],
  ['hair-removal', /\b(wax|laser)\b/i],
  ['spa', /\b(spa|hammam|body polish)\b/i],
  ['hair', /\b(hair|haircut|keratin|colou?r|blow-?dry)\b/i],
];
const CITIES = ['Islamabad', 'Lahore', 'Karachi', 'Rawalpindi'];

const FAQ: [RegExp, string][] = [
  [/\b(cancel)/i, 'To cancel, go to Account → My bookings and tap "Cancel" on the appointment. Online cancellation closes a few hours before the start time (each salon sets its own notice period) — after that, please call the salon.'],
  [/\b(reschedul|change (the )?time|move my)/i, 'To change the time, open Account → My bookings and choose "Reschedule". You will see the live free slots for the same services and can pick a new one.'],
  [/\b(waitlist|fully booked|no slots)/i, 'If a day is fully booked, tap "Join waitlist" on the time picker. If someone cancels and a slot opens, we email you straight away.'],
  [/\b(review|rate|rating)/i, 'After your visit is marked completed, open My bookings and tap "Leave a review". Only customers with a completed booking can review, so every rating is verified.'],
  [/\b(list|register|add) (my )?(salon|business|spa)|for business|salon owner/i, 'Salon owners can tap "List your business", register the salon, then add services, the team and working hours from the dashboard. Publish when the launch checklist is complete.'],
  [/\b(pay|payment|card)/i, 'Payment is made at the salon after your appointment. Prices shown on Velora are in PKR.'],
  [/\b(how (do|can) i book|how to book|make a booking)/i, 'Open a salon, add one or more services, choose a professional (or "Any professional"), pick a date and an available time, then confirm. You will get a confirmation email instantly.'],
];

export async function offlineAnswer(marketplace: MarketplaceService, text: string, appUrl: string): Promise<{ reply: string; salons: SalonSuggestion[] }> {
  const faq = FAQ.find(([pattern]) => pattern.test(text));
  const category = CATEGORY_WORDS.find(([, pattern]) => pattern.test(text))?.[0];
  const city = CITIES.find((c) => text.toLowerCase().includes(c.toLowerCase()));
  const wantsRecommendation = Boolean(category || city) || /\b(recommend|best|suggest|where|near|cheap|top)\b/i.test(text);

  if (faq && !wantsRecommendation) return { reply: faq[1], salons: [] };

  if (wantsRecommendation) {
    const sort = /\bcheap|affordable|budget\b/i.test(text) ? 'price' : 'recommended';
    const { items } = await marketplace.search({ category, city, sort, page: 1, pageSize: 3 });
    if (!items.length) return { reply: `I couldn't find a matching salon${city ? ` in ${city}` : ''} yet. Try another city or browse all salons.`, salons: [] };
    const salons = items.map((s) => ({ slug: s.slug, name: s.name, city: s.city, area: s.area, ratingAverage: s.ratingAverage, ratingCount: s.ratingCount, minPrice: s.minPrice }));
    const lines = salons.map((s) => `• ${s.name} — ${s.area}, ${s.city} · ★ ${s.ratingAverage} (${s.ratingCount}) · from PKR ${s.minPrice.toLocaleString('en-PK')}`);
    return { reply: `Here are some ${sort === 'price' ? 'great-value' : 'top-rated'} options:\n${lines.join('\n')}\n\nOpen one to see services and live availability.`, salons };
  }

  return {
    reply: `Hi! I'm Velo, Velora's assistant. I can recommend salons (e.g. "best nail salon in Lahore"), explain booking, cancelling or rescheduling, the waitlist and reviews. Browse everything at ${appUrl}.`,
    salons: [],
  };
}
