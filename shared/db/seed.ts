import type { Database } from './database';
import { users, salons, bookings, reviews } from './schema';
import { randomUUID as uuid } from 'node:crypto';
import { Catalog } from '../model';
export const DEMO_CUSTOMER = '11111111-1111-4111-8111-111111111111';
export const DEMO_PROVIDER = '22222222-2222-4222-8222-222222222222';
export async function seedDemo(db: Database) {
  if ((await db.select().from(salons).limit(1)).length) return;
  await db.transaction(async (tx) => {
    await tx
      .insert(users)
      .values([
        { id: DEMO_CUSTOMER, name: 'Ayesha Khan', role: 'customer' },
        { id: DEMO_PROVIDER, name: 'Sara Malik', role: 'provider' },
      ])
      .onConflictDoNothing();
    const menu: Catalog['services'] = [
      ['Cut & blow dry', 'Hair', 1800, 45],
      ['Gel manicure', 'Nails', 2100, 60],
      ['Hydrating facial', 'Skin', 3200, 60],
      ['Deep tissue massage', 'Massage', 4200, 60],
      ['Brow shaping', 'Brows', 700, 20],
      ['Evening glam', 'Makeup', 5500, 75],
      ['Full arms', 'Waxing', 1400, 30],
      ['Beard trim', 'Barber', 900, 20],
      ['Gloss treatment', 'Hair', 3500, 45],
    ].map(([name, category, price, duration]) => ({
      id: uuid(),
      name: String(name),
      category: category as Catalog['services'][number]['category'],
      price: Number(price),
      duration: Number(duration),
    }));
    for (const [i, name] of [
      'Studio Saffron',
      'The Willow Spa',
      'Bare & Polished',
      'Muse Hair Co.',
      'Velvet Room',
      'The Cut House',
    ].entries()) {
      const services = [
        [0, 1, 2, 4, 8],
        [3, 2, 6],
        [1, 4, 5],
        [8, 0, 5],
        [2, 3, 5, 6],
        [7, 0, 8],
      ][i].map((j) => ({ ...menu[j], id: uuid(), price: menu[j].price + i * 150 }));
      const team = ['Noor', 'Amna', 'Zain'].map((name, j) => ({
        id: uuid(),
        name,
        skills: [
          ...new Set(services.filter((_, k) => j === 2 || k % 2 === j).map((v) => v.category)),
        ],
        hours: Array.from({ length: 7 }, () => ({ start: 600, end: 1200 })),
        leave: [],
      }));
      const data = {
        name,
        services,
        team,
        about:
          'A relaxed neighbourhood studio for personal care. Choose a specialist or combine treatments in one visit.',
        city: ['Islamabad', 'Islamabad', 'Rawalpindi', 'Lahore', 'Lahore', 'Islamabad'][i],
        address: [
          'F-7 Markaz',
          'Bahria Enclave',
          'Saddar',
          'Gulberg III',
          'DHA Phase 5',
          'F-10 Markaz',
        ][i],
        photo:
          'https://images.unsplash.com/photo-' +
          [
            '1560066984-138dadb4c035',
            '1540555700478-4be289fbecef',
            '1604654894610-df63bc536371',
            '1521590832167-7bcbfaa6381f',
            '1570172619644-dfd03ed5d881',
            '1585747860715-2ba37e788b70',
          ][i] +
          '?w=960&q=80&fit=crop',
      };
      const [s] = await tx
        .insert(salons)
        .values({ owner: DEMO_PROVIDER, email: 'studio@example.test', data })
        .returning();
      const v = services[0];
      const [b] = await tx
        .insert(bookings)
        .values({
          salon: s.id,
          name: 'Ayesha Khan',
          customer: DEMO_CUSTOMER,
          email: 'client@example.test',
          date: '2025-01-04',
          status: 'completed',
          segments: [
            {
              service: v.id,
              staff: team[0].id,
              label: v.name,
              category: v.category,
              price: v.price,
              technician: team[0].name,
              start: 600,
              end: 600 + v.duration,
            },
          ],
        })
        .returning();
      await tx
        .insert(reviews)
        .values({
          booking: b.id,
          stars: i % 3 === 2 ? 4 : 5,
          comment: [
            'Noor took time to understand exactly what I wanted.',
            'A wonderfully quiet hour.',
            'Loved the attention to detail.',
            'My hair feels so soft.',
            'A very welcoming team.',
            'Quick and precise.',
          ][i],
        });
    }
  });
}
