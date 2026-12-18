import { z } from 'zod';

export const cartSchema = z
  .array(z.object({ serviceId: z.uuid(), staffId: z.uuid().nullable().default(null) }))
  .min(1, 'Add at least one service')
  .max(6, 'A single visit can include at most 6 services');

export const availabilitySchema = z.object({ salonId: z.uuid(), date: z.iso.date(), items: cartSchema });
export type AvailabilityInput = z.infer<typeof availabilitySchema>;

export const availabilityDaysSchema = z.object({
  salonId: z.uuid(),
  from: z.iso.date(),
  days: z.number().int().min(1).max(31).default(14),
  items: cartSchema,
});
export type AvailabilityDaysInput = z.infer<typeof availabilityDaysSchema>;

export const createBookingSchema = z.object({
  salonId: z.uuid(),
  items: cartSchema,
  startsAt: z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
  note: z.string().trim().max(500).default(''),
  idempotencyKey: z.string().regex(/^[\w-]{8,64}$/).optional(),
});
export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const customerCancelSchema = z.object({ reason: z.string().trim().max(300).default('') });
export const salonCancelSchema = z.object({ reason: z.string().trim().min(3, 'Tell the client why').max(300) });
export const rescheduleSchema = z.object({ startsAt: z.iso.datetime({ offset: true }).transform((v) => new Date(v)) });

export const myBookingsSchema = z.object({ scope: z.enum(['upcoming', 'past', 'all']).default('all') });
export const salonBookingsSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  status: z.enum(['confirmed', 'completed', 'no_show', 'cancelled']).optional(),
  staffId: z.uuid().optional(),
});
export const calendarSchema = z.object({ date: z.iso.date() });

export const waitlistSchema = z.object({ salonId: z.uuid(), serviceId: z.uuid(), staffId: z.uuid().nullable().default(null), date: z.iso.date() });
export type WaitlistInput = z.infer<typeof waitlistSchema>;
