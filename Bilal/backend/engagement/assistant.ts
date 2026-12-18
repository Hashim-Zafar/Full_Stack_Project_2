import { HttpException, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Database, InjectDb, demoEnabled } from '../../../shared/db/database';
import { salons } from '../../../shared/db/schema';
import { money } from '../../../shared/model';
import { rankingRequest, DEFAULT_ANTHROPIC_MODEL, anthropicHeaders } from './anthropic';

const help = [
  [
    /^(how (do|can) i )?(book|schedule)( an appointment| a service)?$/,
    'Open a salon, select one or more services, choose specialists and a date, then pick a time and confirm.',
  ],
  [
    /^(how (do|can) i )?cancel( my| an)?( appointment| booking)?$/,
    'Open My visits, choose Cancel and enter a reason. Your salon receives an email.',
  ],
  [
    /^(how (do|can) i )?(leave a review|review a salon)$/,
    'After the salon marks your visit complete, open My visits to leave one verified review.',
  ],
  [
    /^(how (do|can) i )?(register|add|list)( my| a)? salon$/,
    'Choose Salon owner at signup. In Studio, add your services, staff and hours, then publish.',
  ],
  [
    /^(how (do|can) i )?(pay|pay for my visit)$/,
    'Prices are in rupees. Pay at the salon. Bloom never asks for card details.',
  ],
] as const;
const suggest =
  /^(?:(?:please )?(?:recommend|find|suggest|show)(?: me)?(?: a)? )?(hair|nails?|skin|massage|brows?|makeup|waxing|barber)(?: services?| salons?)?(?: in ([a-z ]{2,35}?))?(?: (?:under|up to) (?:rs ?|pkr ?)?(\d{1,7}))?$/;
@Injectable()
export class Assistant {
  constructor(@InjectDb() private db: Database) {}
  private calls: number[] = [];
  async answer(question: string, user?: string) {
    const q = question
      .trim()
      .toLowerCase()
      .replace(/[?.!]+$/, '')
      .replace(/\s+/g, ' ');
    for (const [pattern, answer] of help) if (pattern.test(q)) return { answer };
    const m = suggest.exec(q);
    if (!m)
      return {
        answer:
          'I only help with Bloom bookings, cancellations, payments, reviews, salon registration and service suggestions. Try “Find hair in Islamabad under 3000”.',
      };
    const shops = await this.db.select().from(salons);
    const choices = shops
      .filter((s) => !m[2] || s.data.city.toLowerCase() === m[2])
      .flatMap((s) =>
        s.data.services
          .filter(
            (v) =>
              v.category.toLowerCase().replace(/s$/, '') === m[1].replace(/s$/, '') &&
              v.price <= Number(m[3] || Infinity),
          )
          .map((v) => ({
            id: s.id + ':' + v.id,
            salon: s.id,
            category: v.category,
            price: v.price,
            duration: v.duration,
            label: s.data.name + ' · ' + v.name + ' · ' + money(v.price),
          })),
      )
      .sort((a, b) => a.price - b.price)
      .slice(0, 10);
    if (!choices.length)
      return { answer: 'No matching services. Try a higher budget or a different city.' };
    const key = process.env.ANTHROPIC_API_KEY;
    let ranked = choices;
    // Only send validated numerical attributes, opaque IDs and category enums.
    if (key && user && !demoEnabled() && choices.length > 1) {
      this.calls = this.calls.filter((t) => Date.now() - t < 60000);
      if (this.calls.length >= 12) throw new HttpException('Please try again in a minute.', 429);
      this.calls.push(Date.now());
      try {
        const content = JSON.stringify({
          budget: m[3],
          candidates: choices.map(({ id, price, category, duration }) => ({
            id,
            price,
            category,
            duration,
          })),
        });
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: anthropicHeaders(key, process.env.ANTHROPIC_WORKSPACE_ID),
          body: JSON.stringify(
            rankingRequest(process.env.ANTHROPIC_MODEL || DEFAULT_ANTHROPIC_MODEL, content),
          ),
          signal: AbortSignal.timeout(5500),
        });
        if (!res.ok) throw Error();
        const { ids } = z
          .object({ ids: z.array(z.string()).length(choices.length) })
          .parse(JSON.parse((await res.json()).content[0].text));
        if (new Set(ids).size === choices.length && choices.every((c) => ids.includes(c.id)))
          ranked = choices.slice().sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      } catch {
        console.warn('Using local service ranking');
      }
    }
    return {
      answer: 'Matching treatments',
      matches: ranked.slice(0, 3).map(({ salon, label }) => ({ salon, label })),
    };
  }
}
