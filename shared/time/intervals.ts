/**
 * Half-open time intervals [start, end) in epoch milliseconds.
 * Half-open means a booking ending at 10:00 does NOT overlap one starting at 10:00.
 */
export type Interval = { start: number; end: number };

export const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end;

export const contains = (outer: Interval, inner: Interval) => outer.start <= inner.start && inner.end <= outer.end;

/** Sorts and merges overlapping/adjacent intervals. */
export function mergeIntervals(intervals: Interval[]): Interval[] {
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Interval[] = [];
  for (const current of sorted) {
    const last = merged[merged.length - 1];
    if (last && current.start <= last.end) last.end = Math.max(last.end, current.end);
    else merged.push({ ...current });
  }
  return merged;
}

/** True when `candidate` is free of every interval in `busy`. */
export const isFree = (candidate: Interval, busy: Interval[]) => !busy.some((b) => overlaps(candidate, b));

/** Total length in minutes of the union of the intervals. */
export const totalMinutes = (intervals: Interval[]) =>
  mergeIntervals(intervals).reduce((sum, i) => sum + (i.end - i.start), 0) / 60_000;
