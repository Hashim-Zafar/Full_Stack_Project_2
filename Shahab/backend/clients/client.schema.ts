import { primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { updatedAt } from '../../../shared/db/columns';
import { velora } from '../../../shared/db/namespace';
import { profiles } from '../../../Bilal/backend/identity/identity.schema';
import { salons } from '../salons/salon.schema';

/** Private notes a salon keeps about a client (allergies, preferences). */
export const clientNotes = velora.table(
  'client_notes',
  {
    salonId: uuid('salon_id').notNull().references(() => salons.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
    notes: text('notes').notNull().default(''),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.salonId, t.customerId] })],
);
