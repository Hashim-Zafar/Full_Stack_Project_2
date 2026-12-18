import { z } from 'zod';

const minute = z.number().int().min(0).max(1440);
const date = z.iso.date();

export const staffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  title: z.string().trim().min(2).max(80).default('Stylist'),
  email: z.email().max(254).nullable().optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  bio: z.string().trim().max(600).default(''),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#8b5cf6'),
  isActive: z.boolean().default(true),
  serviceIds: z.array(z.uuid()).max(200).optional(),
});
export type StaffInput = z.infer<typeof staffSchema>;
export const updateStaffSchema = staffSchema.partial();

export const staffServicesSchema = z.object({ serviceIds: z.array(z.uuid()).max(200) });

export const shiftsSchema = z.object({
  shifts: z
    .array(z.object({ weekday: z.number().int().min(0).max(6), startMinute: minute, endMinute: minute }))
    .max(50)
    .refine((all) => all.every((s) => s.startMinute < s.endMinute), 'Each shift must end after it starts'),
});
export type ShiftInput = z.infer<typeof shiftsSchema>['shifts'][number];

/**
 * Leave / blocked time expressed in the salon's local calendar.
 * Omit the minutes for full-day leave; give them for part of a day (e.g. a doctor's appointment).
 */
export const timeOffSchema = z
  .object({
    staffId: z.uuid(),
    startDate: date,
    endDate: date.optional(),
    startMinute: minute.optional(),
    endMinute: minute.optional(),
    reason: z.string().trim().max(200).default(''),
  })
  .refine((v) => (v.startMinute === undefined) === (v.endMinute === undefined), 'Give both start and end time, or neither for full days')
  .refine((v) => !v.endDate || v.endDate >= v.startDate, 'End date must not be before start date');
export type TimeOffInput = z.infer<typeof timeOffSchema>;

export const rangeQuerySchema = z.object({ from: date, to: date }).refine((v) => v.to >= v.from, 'Invalid range');
