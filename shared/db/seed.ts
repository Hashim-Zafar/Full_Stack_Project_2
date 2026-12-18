import type { Database } from './database';
import { users, providers } from './schema';

export const DEMO_CUSTOMER = '10000000-0000-4000-8000-000000000001';
export const DEMO_PROVIDER = '10000000-0000-4000-8000-000000000002';
const names = [
  ['Adeel Khan', 'Electricians', 'Islamabad', 'Lighting, wiring and routine electrical service', ['Lighting', 'Electrical repair', 'Maintenance'], 2500, 8],
  ['Sara Malik', 'Tutors', 'Rawalpindi', 'Patient tutoring in mathematics and computer science', ['Mathematics', 'Computer science', 'Exam preparation'], 1800, 5],
  ['Zain Ahmed', 'Photographers', 'Islamabad', 'Product, event and portrait photography', ['Photography', 'Editing', 'Events'], 4500, 7],
  ['Hira Siddiqui', 'Designers', 'Islamabad', 'Brand identity and digital design for local businesses', ['Branding', 'Graphic design', 'UI design'], 3500, 4],
  ['Usman Ali', 'Mechanics', 'Rawalpindi', 'Vehicle servicing and general diagnostics', ['Vehicle service', 'Diagnostics', 'Maintenance'], 2000, 10],
  ['Mariam Raza', 'Home Repair', 'Islamabad', 'Home maintenance and repair coordination', ['Home maintenance', 'Fixtures', 'Repairs'], 3000, 6],
] as const;
export async function seedDemo(db: Database) {
  await db.insert(users).values({ id: DEMO_CUSTOMER, name: 'Demo Customer', role: 'customer' }).onConflictDoNothing();
  for (const [i, item] of names.entries()) {
    const [name, category, city, bio, skills, rate, experience] = item;
    const userId = '10000000-0000-4000-8000-' + String(i + 2).padStart(12, '0');
    const id = '20000000-0000-4000-8000-' + String(i + 1).padStart(12, '0');
    await db.insert(users).values({ id: userId, name, role: 'provider' }).onConflictDoNothing();
    await db.insert(providers).values({ id, userId, name, category, city, bio, skills: [...skills], rate, experience }).onConflictDoNothing();
  }
}
