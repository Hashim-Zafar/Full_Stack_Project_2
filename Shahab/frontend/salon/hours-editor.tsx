'use client';
import { WEEKDAYS, fromTimeInput, toTimeInput } from '../../../shared/frontend/format';
import type { OpeningHours } from '../../../shared/frontend/types';
import { Input, Toggle } from '../../../shared/frontend/ui';

const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Weekly opening hours: a toggle and open/close times per weekday. */
export function HoursEditor({ value, onChange }: { value: OpeningHours[]; onChange: (hours: OpeningHours[]) => void }) {
  const byDay = new Map(value.map((h) => [h.weekday, h]));
  const set = (weekday: number, next: OpeningHours | null) =>
    onChange([...value.filter((h) => h.weekday !== weekday), ...(next ? [next] : [])].sort((a, b) => a.weekday - b.weekday));

  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-white">
      {ORDER.map((weekday) => {
        const day = byDay.get(weekday);
        return (
          <div key={weekday} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="w-32"><Toggle checked={Boolean(day)} onChange={(on) => set(weekday, on ? { weekday, opensAt: 600, closesAt: 1200 } : null)} label={WEEKDAYS[weekday]} /></div>
            {day ? (
              <div className="flex items-center gap-2">
                <Input type="time" step={900} value={toTimeInput(day.opensAt)} onChange={(e) => set(weekday, { ...day, opensAt: fromTimeInput(e.target.value) })} className="w-32" aria-label={`${WEEKDAYS[weekday]} opens`} />
                <span className="text-muted">to</span>
                <Input type="time" step={900} value={toTimeInput(day.closesAt)} onChange={(e) => set(weekday, { ...day, closesAt: fromTimeInput(e.target.value) })} className="w-32" aria-label={`${WEEKDAYS[weekday]} closes`} />
              </div>
            ) : (
              <span className="text-sm text-muted">Closed</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export const DEFAULT_HOURS: OpeningHours[] = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opensAt: 600, closesAt: 1260 }));
