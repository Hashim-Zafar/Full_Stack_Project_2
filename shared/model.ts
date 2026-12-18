import { z } from 'zod';
export const categories = [
  'Hair',
  'Nails',
  'Skin',
  'Massage',
  'Brows',
  'Makeup',
  'Waxing',
  'Barber',
] as const;
const name = z.string().trim().min(2).max(90);
const minutes = z.int().min(0).max(1440);
const interval = z
  .object({ start: minutes, end: minutes })
  .refine((i) => i.start < i.end, 'End must follow start');
const staff = z.object({
  id: z.uuid(),
  name,
  skills: z.array(z.enum(categories)).min(1),
  hours: z.array(interval.nullable()).length(7),
  leave: z.array(interval.safeExtend({ date: z.iso.date() })).max(365),
});
export const catalog = z
  .object({
    name,
    city: name,
    address: z.string().trim().min(4).max(200),
    about: z.string().trim().max(800),
    photo: z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(700)]),
    services: z
      .array(
        z.object({
          id: z.uuid(),
          name,
          category: z.enum(categories),
          price: z.int().min(1).max(1000000),
          duration: z.int().min(5).max(480),
        }),
      )
      .min(1)
      .max(100),
    team: z.array(staff).min(1).max(60),
  })
  .refine(
    (s) => [s.services, s.team].every((a) => new Set(a.map((x) => x.id)).size === a.length),
    'Duplicate ID',
  )
  .refine(
    (s) => s.services.every((v) => s.team.some((t) => t.skills.includes(v.category))),
    'Assign a specialist for every service category',
  );
export type Catalog = z.infer<typeof catalog>;
export type Staff = Catalog['team'][number];
export type Salon = Omit<Catalog, 'team'> & {
  id: string;
  version: string;
  team: Pick<Staff, 'id' | 'name' | 'skills'>[];
  reviews: { name: string; stars: number; comment: string; reply: string | null }[];
};
export type Item = { service: string; staff: string };
export type Segment = Item & {
  label: string;
  technician: string;
  price: number;
  start: number;
  end: number;
  category: Staff['skills'][number];
};
export function localTime(ms = Date.now()) {
  const d = new Date(ms + 5 * 3600000);
  return { date: d.toISOString().slice(0, 10), minute: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
export const time = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
export const money = (n: number) => 'Rs ' + n.toLocaleString('en-US');
