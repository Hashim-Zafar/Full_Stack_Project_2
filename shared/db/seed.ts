import { createHash } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import type { Database } from './database';
import {
  bookingEvents, bookingItems, bookings, categories, profiles, reviews, salonHours, salonMembers, salons,
  services, staff, staffServices, timeOff, weeklyShifts,
} from './schema';
import { addDays, addMinutes, todayIn, weekdayOf, zonedTimeToUtc } from '../time/zoned-time';

/** Deterministic UUID from a label, so seeds are stable and easy to reference in tests. */
export function seedId(label: string): string {
  const h = createHash('sha1').update('velora:' + label).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Fictional demo identities (demo mode only). */
export const DEMO_USERS = {
  customer: { id: seedId('user:ayesha'), email: 'ayesha@demo.velora.pk', fullName: 'Ayesha Raza', phone: '+92 300 1111111' },
  owner: { id: seedId('user:sana'), email: 'sana@demo.velora.pk', fullName: 'Sana Malik', phone: '+92 300 2222222' },
  staff: { id: seedId('user:hira'), email: 'hira@demo.velora.pk', fullName: 'Hira Baig', phone: '+92 300 3333333' },
} as const;
export type DemoPersona = keyof typeof DEMO_USERS;

const CATEGORIES = [
  ['hair', 'Hair', 'Cuts, colour, blow-dry and treatments', 'scissors'],
  ['nails', 'Nails', 'Manicures, pedicures, gel and nail art', 'hand'],
  ['barber', 'Barber', "Men's cuts, fades and beard grooming", 'user-round'],
  ['skin', 'Skin & Facials', 'Facials, peels and skin treatments', 'sparkles'],
  ['massage', 'Massage', 'Relaxing and therapeutic massage', 'flower-2'],
  ['makeup', 'Makeup', 'Party, bridal and everyday makeup', 'brush'],
  ['brows-lashes', 'Brows & Lashes', 'Threading, tinting, lifts and extensions', 'eye'],
  ['hair-removal', 'Hair Removal', 'Waxing and laser hair removal', 'zap'],
  ['spa', 'Spa & Wellness', 'Body treatments and spa rituals', 'droplets'],
] as const;

/** Platform categories. Idempotent; runs in every environment. */
export async function seedCategories(db: Database) {
  await db
    .insert(categories)
    .values(CATEGORIES.map(([slug, name, description, icon], i) => ({ id: seedId('category:' + slug), slug, name, description, icon, sortOrder: i })))
    .onConflictDoNothing();
}

type ServiceSeed = [category: string, name: string, minutes: number, price: number, buffer?: number];
type SalonSeed = {
  key: string; name: string; tagline: string; city: string; area: string; address: string; accent: string;
  description: string; hours: [open: number, close: number, sunday?: [number, number]];
  services: ServiceSeed[];
  team: { name: string; title: string; categories: string[]; shift?: 'early' | 'late' | 'split'; color: string }[];
};

const H = (h: number, m = 0) => h * 60 + m;

const SALONS: SalonSeed[] = [
  {
    key: 'glow-studio', name: 'Glow Studio', tagline: 'Hair, nails and skin in the heart of F-7', city: 'Islamabad', area: 'F-7 Markaz',
    address: 'Plot 12, Jinnah Super, F-7 Markaz', accent: '#7c3aed', hours: [H(10), H(21), [H(12), H(18)]],
    description: 'A bright, modern studio known for precision cuts, glossy colour and long-lasting gel nails. Our senior team trained in Dubai and London.',
    services: [
      ['hair', 'Ladies Haircut & Blow-dry', 60, 3500, 10], ['hair', 'Root Colour', 90, 6500, 15], ['hair', 'Keratin Treatment', 150, 18000, 15],
      ['hair', 'Blow-dry & Styling', 45, 2500], ['nails', 'Gel Manicure', 45, 3000, 5], ['nails', 'Spa Pedicure', 60, 3500, 10],
      ['nails', 'Nail Art (per set)', 30, 1500], ['skin', 'Hydrating Facial', 60, 5500, 10], ['makeup', 'Party Makeup', 75, 8000, 10],
    ],
    team: [
      { name: 'Hira Baig', title: 'Senior Stylist', categories: ['hair', 'makeup'], color: '#8b5cf6' },
      { name: 'Mehwish Ali', title: 'Colour Specialist', categories: ['hair'], shift: 'late', color: '#ec4899' },
      { name: 'Zara Qureshi', title: 'Nail Technician', categories: ['nails'], shift: 'split', color: '#14b8a6' },
      { name: 'Nida Farooq', title: 'Skin Therapist', categories: ['skin', 'nails'], shift: 'early', color: '#f59e0b' },
    ],
  },
  {
    key: 'gentlemens-chair', name: "The Gentlemen's Chair", tagline: 'Classic barbering, hot towels, sharp fades', city: 'Islamabad', area: 'Blue Area',
    address: 'Ground Floor, Saeed Plaza, Blue Area', accent: '#0f766e', hours: [H(11), H(22)],
    description: 'Old-school barbershop with a modern edge. Walk out with a sharp fade and a proper hot-towel shave.',
    services: [
      ['barber', 'Haircut', 30, 1200, 5], ['barber', 'Skin Fade', 45, 1800, 5], ['barber', 'Beard Trim & Shape', 20, 800],
      ['barber', 'Hot Towel Shave', 30, 1200, 5], ['barber', 'Cut + Beard Combo', 50, 2500, 5], ['skin', 'Charcoal Face Mask', 20, 1000],
    ],
    team: [
      { name: 'Usman Tariq', title: 'Master Barber', categories: ['barber', 'skin'], color: '#0ea5e9' },
      { name: 'Bilal Ahmed', title: 'Barber', categories: ['barber'], shift: 'late', color: '#22c55e' },
      { name: 'Kamran Shah', title: 'Barber', categories: ['barber', 'skin'], shift: 'early', color: '#f97316' },
    ],
  },
  {
    key: 'lotus-day-spa', name: 'Lotus Day Spa', tagline: 'Slow down. Breathe. Restore.', city: 'Lahore', area: 'Gulberg III',
    address: '45-C, Main Boulevard, Gulberg III', accent: '#b45309', hours: [H(10), H(20), [H(12), H(20)]],
    description: 'A calm urban retreat offering signature massages, hammam rituals and results-driven facials.',
    services: [
      ['massage', 'Swedish Massage (60 min)', 60, 7000, 15], ['massage', 'Deep Tissue Massage', 90, 9500, 15],
      ['massage', 'Hot Stone Therapy', 75, 9000, 15], ['spa', 'Moroccan Hammam Ritual', 90, 12000, 20],
      ['skin', 'Gold Radiance Facial', 75, 8500, 10], ['spa', 'Body Polish', 45, 5000, 10],
    ],
    team: [
      { name: 'Farah Siddiqui', title: 'Lead Therapist', categories: ['massage', 'spa'], color: '#d97706' },
      { name: 'Ayesha Noor', title: 'Massage Therapist', categories: ['massage'], shift: 'late', color: '#65a30d' },
      { name: 'Rabia Khan', title: 'Aesthetician', categories: ['skin', 'spa'], shift: 'split', color: '#db2777' },
    ],
  },
  {
    key: 'nail-theory', name: 'Nail Theory', tagline: 'Gel, acrylics and nail art that lasts', city: 'Lahore', area: 'DHA Phase 5',
    address: '88-CCA, DHA Phase 5', accent: '#be123c', hours: [H(11), H(21)],
    description: 'Specialist nail bar. Hygienic single-use tools, 300+ gel shades and award-winning nail artists.',
    services: [
      ['nails', 'Classic Manicure', 30, 1800], ['nails', 'Gel Manicure', 45, 2800, 5], ['nails', 'Acrylic Full Set', 90, 6000, 10],
      ['nails', 'Gel Pedicure', 60, 3500, 10], ['nails', 'Chrome / Ombre Art', 30, 1500], ['hair-removal', 'Hand & Arm Wax', 30, 1500, 5],
    ],
    team: [
      { name: 'Sadia Iqbal', title: 'Nail Artist', categories: ['nails'], color: '#e11d48' },
      { name: 'Komal Javed', title: 'Nail Technician', categories: ['nails', 'hair-removal'], shift: 'late', color: '#7c3aed' },
    ],
  },
  {
    key: 'brow-lash-bar', name: 'Brow & Lash Bar', tagline: 'Defined brows, lifted lashes', city: 'Karachi', area: 'Clifton',
    address: 'Shop 4, Dolmen Mall, Clifton', accent: '#6d28d9', hours: [H(12), H(22), [H(14), H(22)]],
    description: 'Karachi\'s brow and lash specialists — threading, lamination, lifts and lash extensions.',
    services: [
      ['brows-lashes', 'Eyebrow Threading', 15, 500], ['brows-lashes', 'Brow Lamination', 45, 4500, 5],
      ['brows-lashes', 'Lash Lift & Tint', 60, 5500, 10], ['brows-lashes', 'Classic Lash Extensions', 90, 9000, 10],
      ['hair-removal', 'Full Face Threading', 30, 1200], ['makeup', 'Everyday Makeup', 45, 4000, 5],
    ],
    team: [
      { name: 'Maham Aziz', title: 'Lash Artist', categories: ['brows-lashes', 'makeup'], color: '#9333ea' },
      { name: 'Sana Rizvi', title: 'Brow Specialist', categories: ['brows-lashes', 'hair-removal'], shift: 'late', color: '#0891b2' },
      { name: 'Iqra Hassan', title: 'Threading Expert', categories: ['brows-lashes', 'hair-removal'], shift: 'early', color: '#ca8a04' },
    ],
  },
  {
    key: 'mehndi-makeup-house', name: 'Mehndi & Makeup House', tagline: 'Bridal and party glam since 2012', city: 'Karachi', area: 'DHA Phase 6',
    address: '23-Bukhari Commercial, DHA Phase 6', accent: '#a21caf', hours: [H(11), H(21)],
    description: 'Bridal, nikkah and party makeup by senior artists, with hairstyling and airbrush finishes.',
    services: [
      ['makeup', 'Party Makeup + Hairstyle', 120, 15000, 15], ['makeup', 'Nikkah Makeup', 150, 35000, 30],
      ['makeup', 'Airbrush Makeup', 90, 18000, 15], ['hair', 'Bridal Hairstyling', 60, 6000, 10], ['skin', 'Pre-bridal Facial', 60, 6000, 10],
    ],
    team: [
      { name: 'Shazia Mirza', title: 'Senior Makeup Artist', categories: ['makeup', 'hair'], color: '#c026d3' },
      { name: 'Anum Sheikh', title: 'Makeup Artist', categories: ['makeup', 'skin'], shift: 'late', color: '#059669' },
    ],
  },
  {
    key: 'fade-factory', name: 'Fade Factory', tagline: 'Fresh fades, fast', city: 'Rawalpindi', area: 'Saddar',
    address: 'Bank Road, Saddar', accent: '#1d4ed8', hours: [H(10), H(22), [H(12), H(20)]],
    description: 'Quick, precise and affordable. Book a fade on your lunch break.',
    services: [
      ['barber', 'Fade Haircut', 30, 900, 5], ['barber', 'Kids Haircut', 20, 600], ['barber', 'Beard Line-up', 15, 400],
      ['barber', 'Hair + Beard Package', 45, 1300, 5], ['hair', 'Hair Colour (Men)', 45, 2000, 10],
    ],
    team: [
      { name: 'Ali Raza', title: 'Barber', categories: ['barber', 'hair'], color: '#2563eb' },
      { name: 'Hamza Butt', title: 'Barber', categories: ['barber'], shift: 'late', color: '#dc2626' },
      { name: 'Saad Mehmood', title: 'Junior Barber', categories: ['barber'], shift: 'early', color: '#16a34a' },
    ],
  },
  {
    key: 'serene-skin', name: 'Serene Skin Clinic', tagline: 'Clinical results, spa comfort', city: 'Islamabad', area: 'E-11',
    address: 'Executive Complex, E-11/2', accent: '#0e7490', hours: [H(10), H(19)],
    description: 'Dermatologist-led treatments: HydraFacials, chemical peels and laser hair removal.',
    services: [
      ['skin', 'HydraFacial', 60, 12000, 15], ['skin', 'Chemical Peel', 45, 9000, 15], ['hair-removal', 'Laser — Underarms', 20, 4000, 10],
      ['hair-removal', 'Laser — Full Legs', 60, 15000, 15], ['skin', 'Acne Clinic Consultation', 30, 3000, 5],
    ],
    team: [
      { name: 'Dr. Mariam Yousaf', title: 'Aesthetic Physician', categories: ['skin', 'hair-removal'], color: '#0891b2' },
      { name: 'Hina Akram', title: 'Laser Technician', categories: ['hair-removal', 'skin'], shift: 'late', color: '#7c3aed' },
    ],
  },
];

const SEED_CUSTOMERS = ['Fatima Zahid', 'Hamza Iqbal', 'Mariam Khalid', 'Omar Farooq', 'Zainab Ahmed', 'Danish Ali', 'Amna Tariq', 'Saad Hussain'];
const REVIEW_TEXTS: [number, string][] = [
  [5, 'Absolutely loved it. Professional, on time and the result was exactly what I asked for.'],
  [5, 'Best experience in the city. Spotless studio and really friendly team.'],
  [4, 'Great service, slightly delayed start but worth the wait.'],
  [5, 'Booked online in a minute and everything went perfectly. Will be back!'],
  [4, 'Very skilled staff. Prices are fair for the quality.'],
  [3, 'Decent overall, but the waiting area was crowded.'],
  [5, 'Incredible attention to detail. Highly recommend.'],
];

function shiftsFor(kind: SalonSeed['team'][number]['shift'], open: number, close: number): [number, number][] {
  switch (kind) {
    case 'early': return [[open, Math.min(close, open + H(8))]];
    case 'late': return [[Math.max(open, close - H(8)), close]];
    case 'split': return [[open, open + H(4)], [open + H(5), close]];
    default: return [[open, close]];
  }
}

/** Fictional marketplace content for demo mode. Runs once on an empty database. */
export async function seedDemo(db: Database) {
  await seedCategories(db);
  const [existing] = await db.select({ id: salons.id }).from(salons).limit(1);
  if (existing) return;

  const tz = 'Asia/Karachi';
  const today = todayIn(tz);
  const categoryIds = new Map<string, string>(CATEGORIES.map(([slug]) => [slug, seedId('category:' + slug)]));

  await db.transaction(async (tx) => {
    await tx.insert(profiles).values([
      ...Object.values(DEMO_USERS),
      ...SEED_CUSTOMERS.map((fullName, i) => ({ id: seedId('customer:' + i), fullName, email: `customer${i + 1}@demo.velora.pk` })),
    ]);

    for (const [salonIndex, s] of SALONS.entries()) {
      const salonId = seedId('salon:' + s.key);
      await tx.insert(salons).values({
        id: salonId, slug: s.key, name: s.name, tagline: s.tagline, description: s.description, city: s.city, area: s.area,
        addressLine: s.address, phone: `+92 51 ${String(5550100 + salonIndex)}`, email: `hello@${s.key}.demo.velora.pk`,
        accentColor: s.accent, status: 'published', timezone: tz,
      });
      const [open, close, sunday] = s.hours;
      await tx.insert(salonHours).values([
        ...[1, 2, 3, 4, 5, 6].map((weekday) => ({ salonId, weekday, opensAt: open, closesAt: close })),
        ...(sunday ? [{ salonId, weekday: 0, opensAt: sunday[0], closesAt: sunday[1] }] : []),
      ]);

      const serviceRows = s.services.map(([category, name, durationMinutes, price, bufferMinutes = 0], i) => ({
        id: seedId(`service:${s.key}:${i}`), salonId, categoryId: categoryIds.get(category)!, category, name,
        durationMinutes, price, bufferMinutes, sortOrder: i,
        description: `${name} by our trained professionals.`,
      }));
      await tx.insert(services).values(serviceRows.map(({ category: _category, ...row }) => row));

      for (const [staffIndex, member] of s.team.entries()) {
        const staffId = seedId(`staff:${s.key}:${staffIndex}`);
        await tx.insert(staff).values({ id: staffId, salonId, name: member.name, title: member.title, color: member.color, sortOrder: staffIndex, bio: `${member.title} at ${s.name}.` });
        const skills = serviceRows.filter((svc) => member.categories.includes(svc.category));
        if (skills.length) await tx.insert(staffServices).values(skills.map((svc) => ({ salonId, staffId, serviceId: svc.id })));
        const workdays = [1, 2, 3, 4, 5, 6, ...(sunday && staffIndex === 0 ? [0] : [])];
        await tx.insert(weeklyShifts).values(
          workdays.flatMap((weekday) => {
            const [o, c] = weekday === 0 && sunday ? sunday : [open, close];
            return shiftsFor(member.shift, o, c).map(([startMinute, endMinute]) => ({ salonId, staffId, weekday, startMinute, endMinute }));
          }),
        );
      }

      // Past completed visits with verified reviews, so ratings are real aggregates.
      for (let v = 0; v < 6; v++) {
        let date = addDays(today, -(3 + v * 7 + salonIndex));
        if (weekdayOf(date) === 0) date = addDays(date, -1);
        const staffIndex = v % s.team.length;
        const staffId = seedId(`staff:${s.key}:${staffIndex}`);
        const service = serviceRows.find((svc) => s.team[staffIndex].categories.includes(svc.category)) ?? serviceRows[0];
        const startsAt = zonedTimeToUtc(date, shiftsFor(s.team[staffIndex].shift, open, close)[0][0] + 60, tz);
        const customerId = seedId('customer:' + ((v + salonIndex) % SEED_CUSTOMERS.length));
        const bookingId = await insertBooking(tx, {
          key: `${s.key}:past:${v}`, salonId, customerId, staffId, staffName: s.team[staffIndex].name, service, startsAt, status: 'completed',
        });
        const [rating, comment] = REVIEW_TEXTS[(v + salonIndex) % REVIEW_TEXTS.length];
        await tx.insert(reviews).values({
          bookingId, salonId, customerId, rating, comment, createdAt: addMinutes(startsAt, 180),
          ...(v === 0 ? { reply: 'Thank you so much! We look forward to seeing you again.', repliedAt: addMinutes(startsAt, 600) } : {}),
        });
      }
    }

    // Demo membership: Sana owns Glow Studio; Hira (a stylist there) has a staff login.
    const glowId = seedId('salon:glow-studio');
    await tx.insert(salonMembers).values([
      { salonId: glowId, userId: DEMO_USERS.owner.id, email: DEMO_USERS.owner.email, role: 'owner' },
      { salonId: glowId, userId: DEMO_USERS.staff.id, email: DEMO_USERS.staff.email, role: 'staff', staffId: seedId('staff:glow-studio:0') },
    ]);

    // Upcoming appointments so the salon calendar and "My bookings" are not empty.
    const glow = SALONS[0];
    const nextWorkday = (offset: number) => {
      let date = addDays(today, offset);
      while (weekdayOf(date) === 0) date = addDays(date, 1);
      return date;
    };
    const svc = (i: number) => {
      const [category, name, durationMinutes, price, bufferMinutes = 0] = glow.services[i];
      return { id: seedId(`service:glow-studio:${i}`), category, name, durationMinutes, price, bufferMinutes };
    };
    const upcoming: [day: number, minute: number, staffIndex: number, serviceIndex: number, customer: string][] = [
      [1, H(12), 0, 0, DEMO_USERS.customer.id],
      [1, H(15), 0, 3, seedId('customer:1')],
      [1, H(13), 1, 1, seedId('customer:2')],
      [1, H(11), 2, 4, seedId('customer:3')],
      [2, H(16), 3, 7, seedId('customer:4')],
      [3, H(14), 1, 2, seedId('customer:5')],
    ];
    for (const [i, [day, minute, staffIndex, serviceIndex, customerId]] of upcoming.entries()) {
      await insertBooking(tx, {
        key: `glow:upcoming:${i}`, salonId: glowId, customerId, staffId: seedId(`staff:glow-studio:${staffIndex}`),
        staffName: glow.team[staffIndex].name, service: svc(serviceIndex), startsAt: zonedTimeToUtc(nextWorkday(day), minute, tz), status: 'confirmed',
      });
    }
    // A completed visit Ayesha has not reviewed yet (lets the demo show the review flow).
    await insertBooking(tx, {
      key: 'glow:ayesha:past', salonId: glowId, customerId: DEMO_USERS.customer.id, staffId: seedId('staff:glow-studio:2'),
      staffName: glow.team[2].name, service: svc(4), startsAt: zonedTimeToUtc(addDays(today, -2), H(17), tz), status: 'completed',
    });
    // Mehwish is on leave for a whole day later this week.
    const leaveDay = nextWorkday(4);
    await tx.insert(timeOff).values({
      salonId: glowId, staffId: seedId('staff:glow-studio:1'), reason: 'Annual leave',
      startsAt: zonedTimeToUtc(leaveDay, 0, tz), endsAt: zonedTimeToUtc(addDays(leaveDay, 1), 0, tz),
    });

    // Recalculate denormalised rating aggregates from the inserted reviews.
    await tx.execute(sql`
      update velora.salons s set rating_average = coalesce(r.avg, 0), rating_count = coalesce(r.cnt, 0)
      from (select salon_id, round(avg(rating)::numeric, 2) as avg, count(*)::int as cnt from velora.reviews group by salon_id) r
      where r.salon_id = s.id`);
  });
}

type SeedService = { id: string; name: string; durationMinutes: number; price: number; bufferMinutes: number };

async function insertBooking(
  tx: Parameters<Parameters<Database['transaction']>[0]>[0],
  b: { key: string; salonId: string; customerId: string; staffId: string; staffName: string; service: SeedService; startsAt: Date; status: 'confirmed' | 'completed' },
) {
  const id = seedId('booking:' + b.key);
  const endsAt = addMinutes(b.startsAt, b.service.durationMinutes);
  await tx.insert(bookings).values({
    id, reference: 'VL' + id.replace(/-/g, '').slice(0, 6).toUpperCase(), salonId: b.salonId, customerId: b.customerId,
    status: b.status, startsAt: b.startsAt, endsAt, totalPrice: b.service.price, currency: 'PKR', createdAt: addMinutes(b.startsAt, -60 * 24 * 3),
  });
  await tx.insert(bookingItems).values({
    bookingId: id, salonId: b.salonId, serviceId: b.service.id, staffId: b.staffId, serviceName: b.service.name, staffName: b.staffName,
    durationMinutes: b.service.durationMinutes, price: b.service.price, position: 0, startsAt: b.startsAt, endsAt,
    blockedUntil: addMinutes(endsAt, b.service.bufferMinutes),
  });
  await tx.insert(bookingEvents).values({ bookingId: id, type: 'created', actorId: b.customerId, actorRole: 'customer', details: { source: 'seed' } });
  if (b.status === 'completed') await tx.insert(bookingEvents).values({ bookingId: id, type: 'completed', actorRole: 'salon', details: {} });
  return id;
}

