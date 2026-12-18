'use client';
import { useEffect, useMemo, useState } from 'react';
import { BellRing, CalendarX2, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiRequest, errorMessage } from '../../../shared/frontend/api';
import { addDays, calendarDate, minuteLabel, todayIn } from '../../../shared/frontend/format';
import type { CartLine, DayAvailability, Slot } from '../../../shared/frontend/types';
import { Button, ErrorNote, Skeleton, cx } from '../../../shared/frontend/ui';

const WINDOW = 14;

/**
 * Date strip + time grid powered by the availability engine.
 * 1. POST /availability/days → which of the next 14 days have openings
 * 2. POST /availability      → exact start times for the chosen day
 * Re-queries whenever the cart (services or professionals) changes.
 */
export function TimePicker({ salonId, timezone, cart, selected, onSelect, onWaitlist }: {
  salonId: string;
  timezone: string;
  cart: CartLine[];
  selected: Slot | null;
  onSelect: (slot: Slot | null, date: string) => void;
  onWaitlist?: (date: string) => void;
}) {
  const today = todayIn(timezone);
  const [from, setFrom] = useState(today);
  const [date, setDate] = useState<string | null>(null);
  const [days, setDays] = useState<DayAvailability[] | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [error, setError] = useState('');
  const cartKey = JSON.stringify(cart);
  const items = useMemo(() => JSON.parse(cartKey) as CartLine[], [cartKey]);

  useEffect(() => {
    setDays(null);
    setError('');
    apiRequest<DayAvailability[]>('/availability/days', { method: 'POST', body: { salonId, from, days: WINDOW, items } })
      .then((result) => {
        setDays(result);
        setDate((current) => (current && result.some((d) => d.date === current) ? current : result.find((d) => d.available)?.date ?? result[0].date));
      })
      .catch((e) => setError(errorMessage(e)));
  }, [salonId, from, items]);

  useEffect(() => {
    if (!date) return;
    setSlots(null);
    onSelect(null, date);
    apiRequest<{ slots: Slot[] }>('/availability', { method: 'POST', body: { salonId, date, items } })
      .then((r) => setSlots(r.slots))
      .catch((e) => setError(errorMessage(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salonId, date, items]);

  const periods = useMemo(() => {
    const groups: [string, Slot[]][] = [['Morning', []], ['Afternoon', []], ['Evening', []]];
    for (const s of slots ?? []) groups[s.time < 720 ? 0 : s.time < 1020 ? 1 : 2][1].push(s);
    return groups.filter(([, list]) => list.length);
  }, [slots]);

  if (error) return <ErrorNote message={error} />;

  return (
    <div>
      <div className="flex items-center gap-2">
        <button disabled={from <= today} onClick={() => setFrom(addDays(from, -WINDOW))} className="grid size-9 shrink-0 place-items-center rounded-full border border-line disabled:opacity-30" aria-label="Earlier dates"><ChevronLeft className="size-4" /></button>
        <div className="flex flex-1 gap-2 overflow-x-auto pb-1 scrollbar-none">
          {!days && Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-20 w-16 shrink-0" />)}
          {days?.map((d) => {
            const c = calendarDate(d.date);
            return (
              <button key={d.date} onClick={() => setDate(d.date)}
                className={cx('flex w-16 shrink-0 flex-col items-center rounded-2xl border py-2.5 transition', d.date === date ? 'border-ink bg-ink text-white' : d.available ? 'border-line bg-white hover:border-ink/40' : 'border-dashed border-line bg-transparent text-muted')}>
                <span className="text-xs">{c.weekday}</span>
                <span className="font-display text-xl font-semibold">{c.day}</span>
                <span className={cx('mt-0.5 size-1.5 rounded-full', d.available ? (d.date === date ? 'bg-green-300' : 'bg-success') : 'bg-transparent')} />
              </button>
            );
          })}
        </div>
        <button onClick={() => setFrom(addDays(from, WINDOW))} className="grid size-9 shrink-0 place-items-center rounded-full border border-line" aria-label="Later dates"><ChevronRight className="size-4" /></button>
      </div>

      {date && <p className="mt-5 font-medium">{calendarDate(date).long}</p>}
      <div className="mt-3">
        {!slots && <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="h-11" />)}</div>}
        {slots && slots.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line p-6 text-center">
            <CalendarX2 className="mx-auto size-6 text-muted" />
            <p className="mt-2 font-medium">Fully booked on this day</p>
            <p className="text-sm text-muted">Try another date{onWaitlist ? ', or join the waitlist and we\u2019ll email you if a slot opens.' : '.'}</p>
            {onWaitlist && date && <Button variant="secondary" className="mt-4" onClick={() => onWaitlist(date)}><BellRing className="size-4" />Join waitlist</Button>}
          </div>
        )}
        {periods.map(([label, list]) => (
          <div key={label} className="mb-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {list.map((s) => (
                <button key={s.startsAt} onClick={() => onSelect(s, date!)}
                  className={cx('rounded-xl border py-2.5 text-sm font-medium transition', selected?.startsAt === s.startsAt ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink/40')}>
                  {minuteLabel(s.time)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
