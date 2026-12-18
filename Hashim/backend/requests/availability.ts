export type Interval = { startAt: Date; endAt: Date };
export type WorkSchedule = { workingDays: number[]; startHour: number; endHour: number };
const HOUR = 3_600_000;
const ZONE_OFFSET = 5 * HOUR; // Pakistan Standard Time for this local-marketplace MVP.
export function localDate(date: Date) { return new Date(date.getTime() + ZONE_OFFSET).toISOString().slice(0,10); }
export function intervalsOverlap(a: Interval, b: Interval) {
  return a.startAt < b.endAt && b.startAt < a.endAt;
}
export function calculateSlots(date: string, duration: number, schedule: WorkSchedule, blocked: Interval[], now = new Date()) {
  const midnight = new Date(date + 'T00:00:00+05:00');
  const day = new Date(midnight.getTime() + ZONE_OFFSET).getUTCDay();
  if (!schedule.workingDays.includes(day)) return [];
  const candidates: Interval[] = [];
  for (let minute = schedule.startHour * 60; minute + duration <= schedule.endHour * 60; minute += 30) {
    const startAt = new Date(midnight.getTime() + minute * 60_000);
    const endAt = new Date(startAt.getTime() + duration * 60_000);
    if (startAt > now && !blocked.some(b => intervalsOverlap({ startAt,endAt },b))) candidates.push({startAt,endAt});
  }
  return candidates;
}
