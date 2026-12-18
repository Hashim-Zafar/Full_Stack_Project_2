import { z } from 'zod';
import { isValidTimeZone } from '../../../shared/time/zoned-time';

const minuteOfDay = z.number().int().min(0).max(1440);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour such as #7c3aed');

export const openingHoursSchema = z
  .array(z.object({ weekday: z.number().int().min(0).max(6), opensAt: minuteOfDay, closesAt: minuteOfDay }))
  .max(7)
  .refine((rows) => new Set(rows.map((r) => r.weekday)).size === rows.length, 'Each weekday may appear only once')
  .refine((rows) => rows.every((r) => r.opensAt < r.closesAt), 'Opening time must be before closing time');

const profileFields = {
  name: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(160).default(''),
  description: z.string().trim().max(4000).default(''),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{6,20}$/, 'Enter a valid phone number'),
  email: z.email().max(254),
  addressLine: z.string().trim().min(3).max(200),
  area: z.string().trim().max(80).default(''),
  city: z.string().trim().min(2).max(80),
  timezone: z.string().refine(isValidTimeZone, 'Unknown time zone').default('Asia/Karachi'),
  accentColor: hex.default('#6d28d9'),
  coverImageUrl: z.url().max(500).nullable().optional(),
};

export const createSalonSchema = z.object({ ...profileFields, hours: openingHoursSchema.default([]) });
export type CreateSalonInput = z.infer<typeof createSalonSchema>;

export const updateSalonSchema = z
  .object({
    ...profileFields,
    slotIntervalMinutes: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20), z.literal(30), z.literal(60)]),
    minLeadMinutes: z.number().int().min(0).max(10080),
    maxAdvanceDays: z.number().int().min(1).max(365),
    cancellationNoticeHours: z.number().int().min(0).max(168),
  })
  .partial();
export type UpdateSalonInput = z.infer<typeof updateSalonSchema>;
