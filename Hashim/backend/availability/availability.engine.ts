/**
 * AVAILABILITY ENGINE — pure functions, no database, fully unit-testable.
 *
 * Problem: a customer's cart holds several services done back-to-back
 * (e.g. haircut → blow-dry → manicure). For every possible start time we must
 * assign each service to a professional so that:
 *   1. the professional can perform that service (specialisation),
 *   2. the service fits inside one of their shifts that day,
 *   3. the service + clean-up buffer does not overlap their existing
 *      appointments, leave, or an earlier service in the same cart,
 *   4. a professional the customer explicitly chose is respected.
 *
 * This is a small constraint-satisfaction problem. We solve it with
 * depth-first search + backtracking: try a professional for service 1, then
 * recursively for service 2 … and undo the choice if a later service cannot
 * be placed. "Any professional" candidates are tried least-busy-first, which
 * spreads work evenly across the team.
 *
 * All times are epoch milliseconds (UTC); intervals are half-open [start, end).
 */
import { type Interval, contains, isFree } from '../../../shared/time/intervals';

const MINUTE = 60_000;

export type CartItem = {
  serviceId: string;
  durationMinutes: number;
  bufferMinutes: number;
  /** Professionals qualified for this service. */
  candidateStaffIds: string[];
  /** Set when the customer picked a specific professional. */
  requestedStaffId: string | null;
};

export type StaffDay = {
  staffId: string;
  /** Working shifts for the day, as UTC intervals. */
  working: Interval[];
  /** Existing appointments (incl. buffers) and leave. */
  busy: Interval[];
  /** Minutes already booked that day; used to balance "any professional" picks. */
  loadMinutes: number;
};

export type Assignment = { serviceId: string; staffId: string; start: number; end: number; blockedUntil: number };
export type Slot = { start: number; end: number; assignments: Assignment[] };

export type SlotSearch = {
  /** First and last instants of the local calendar day. */
  dayStart: number;
  dayEnd: number;
  /** Candidate start times are dayStart + k × stepMinutes. */
  stepMinutes: number;
  /** Nothing may start before this (now + minimum booking notice). */
  earliestStart: number;
  items: CartItem[];
  staff: Map<string, StaffDay>;
};

/** Returns every bookable start time of the day, each with a concrete staff assignment. */
export function findSlots(search: SlotSearch): Slot[] {
  if (!search.items.length) return [];
  const step = search.stepMinutes * MINUTE;
  const totalDuration = search.items.reduce((sum, i) => sum + i.durationMinutes, 0) * MINUTE;
  const slots: Slot[] = [];

  for (let start = search.dayStart; start + totalDuration <= search.dayEnd; start += step) {
    if (start < search.earliestStart) continue;
    const assignments = assignFrom(search, 0, start, []);
    if (assignments) slots.push({ start, end: assignments[assignments.length - 1].end, assignments });
  }
  return slots;
}

/** Checks one specific start time (used when confirming a booking). */
export function findSlotAt(search: SlotSearch, start: number): Slot | null {
  if (start < search.earliestStart) return null;
  const assignments = assignFrom(search, 0, start, []);
  return assignments ? { start, end: assignments[assignments.length - 1].end, assignments } : null;
}

/** Depth-first search with backtracking over the cart items. */
function assignFrom(search: SlotSearch, index: number, cursor: number, chosen: Assignment[]): Assignment[] | null {
  if (index === search.items.length) return chosen;
  const item = search.items[index];
  const end = cursor + item.durationMinutes * MINUTE;
  const blockedUntil = end + item.bufferMinutes * MINUTE;

  for (const staffId of orderedCandidates(item, search.staff)) {
    const day = search.staff.get(staffId);
    if (!day) continue;
    const service = { start: cursor, end };
    const blocked = { start: cursor, end: blockedUntil };
    const inShift = day.working.some((shift) => contains(shift, service));
    if (!inShift) continue;
    const earlierInCart = chosen.filter((a) => a.staffId === staffId).map((a) => ({ start: a.start, end: a.blockedUntil }));
    if (!isFree(blocked, day.busy) || !isFree(blocked, earlierInCart)) continue;

    const result = assignFrom(search, index + 1, end, [...chosen, { serviceId: item.serviceId, staffId, start: cursor, end, blockedUntil }]);
    if (result) return result; // otherwise backtrack and try the next professional
  }
  return null;
}

function orderedCandidates(item: CartItem, staff: Map<string, StaffDay>): string[] {
  if (item.requestedStaffId) return item.candidateStaffIds.includes(item.requestedStaffId) ? [item.requestedStaffId] : [];
  return [...item.candidateStaffIds].sort((a, b) => (staff.get(a)?.loadMinutes ?? 0) - (staff.get(b)?.loadMinutes ?? 0));
}
