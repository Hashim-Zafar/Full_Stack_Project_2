/**
 * Single entry point for Drizzle: re-exports every member's tables so
 * migrations are generated from one schema and queries get full typing.
 */
export { velora } from './namespace';
export * from '../../Bilal/backend/identity/identity.schema';
export * from '../../Bilal/backend/engagement/engagement.schema';
export * from '../../Shahab/backend/salons/salon.schema';
export * from '../../Shahab/backend/team/team.schema';
export * from '../../Shahab/backend/clients/client.schema';
export * from '../../Hashim/backend/bookings/booking.schema';
export * from '../../Hashim/backend/notifications/outbox.schema';
