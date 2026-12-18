export type Role = 'customer' | 'provider';
export type Identity = {
  id: string;
  name: string;
  profile: { id: string; name: string; role: Role } | null;
};
import type { Segment, Catalog } from '../model';
export type Visit = {
  id: string;
  customer: string;
  salon: string;
  date: string;
  name: string;
  email: string;
  title?: string;
  location?: string;
  segments: Segment[];
  status: 'confirmed' | 'completed' | 'cancelled';
  reason: string | null;
  review: { stars: number; comment: string; reply: string | null } | null;
};
export type StudioData = { id: string; version: string; data: Catalog; visits: Visit[] };
