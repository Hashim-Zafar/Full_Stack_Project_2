'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useDashboard } from '../../../Shahab/frontend/dashboard/dashboard-shell';
import { addDays, calendarDate, minuteLabel, timeOf, todayIn } from '../../../shared/frontend/format';
import { useApi } from '../../../shared/frontend/use-api';
import type { CalendarDay } from '../../../shared/frontend/types';
import { Avatar, Button, ErrorNote, Input, PageHeader, Spinner, Toggle, cx } from '../../../shared/frontend/ui';
import { AppointmentDrawer } from './appointment-drawer';

const PX_PER_MIN = 1.3;

/** Minutes after local midnight for an ISO instant in the salon's time zone. */
function localMinute(iso: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  return Number(parts.find((p) => p.type === 'hour')!.value) * 60 + Number(parts.find((p) => p.type === 'minute')!.value);
}

const localDate = (iso: string, timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(iso));

/**
 * Day calendar: one column per professional. Grey = not working, striped = leave,
 * coloured blocks = appointments (lighter tail = clean-up buffer).
 */
export function CalendarPage() {
  const { salonId, salon, staffId: myStaffId } = useDashboard();
  const tz = salon.timezone;
  const [date, setDate] = useState(todayIn(tz));
  const [showCancelled, setShowCancelled] = useState(false);
  const [openBooking, setOpenBooking] = useState<string | null>(null);
  const [now, setNow] = useState(() => localMinute(new Date().toISOString(), tz));
  const { data, error, loading, reload } = useApi<CalendarDay>(`/manage/salons/${salonId}/calendar?date=${date}`, { auth: true });

  useEffect(() => {
    const t = setInterval(() => { setNow(localMinute(new Date().toISOString(), tz)); reload(); }, 60_000);
    return () => clearInterval(t);
  }, [tz, reload]);

  const range = useMemo(() => {
    if (!data) return { start: 540, end: 1260 };
    const starts = [...data.staff.flatMap((s) => s.shifts.map((x) => x.startMinute)), ...data.appointments.map((a) => localMinute(a.startsAt, tz))];
    const ends = [...data.staff.flatMap((s) => s.shifts.map((x) => x.endMinute)), ...data.appointments.map((a) => localMinute(a.blockedUntil, tz) || 1440)];
    const start = Math.floor(Math.min(540, ...starts) / 60) * 60;
    const end = Math.ceil(Math.max(1200, ...ends) / 60) * 60;
    return { start, end: Math.min(end, 1440) };
  }, [data, tz]);

  const height = (range.end - range.start) * PX_PER_MIN;
  const y = (minute: number) => (minute - range.start) * PX_PER_MIN;
  const isToday = date === todayIn(tz);
  const label = calendarDate(date);
  const staff = data ? [...data.staff].sort((a, b) => (a.id === myStaffId ? -1 : b.id === myStaffId ? 1 : 0)) : [];

  return (
    <>
      <PageHeader eyebrow="Calendar" title={label.long}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Toggle checked={showCancelled} onChange={setShowCancelled} label="Show cancelled" />
            <Button variant="secondary" size="sm" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day"><ChevronLeft className="size-4" /></Button>
            <Button variant={isToday ? 'primary' : 'secondary'} size="sm" onClick={() => setDate(todayIn(tz))}>Today</Button>
            <Button variant="secondary" size="sm" onClick={() => setDate(addDays(date, 1))} aria-label="Next day"><ChevronRight className="size-4" /></Button>
            <Input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="w-40 py-1.5" />
          </div>
        } />
      {error && <ErrorNote message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && (
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white">
          <div className="grid" style={{ gridTemplateColumns: `64px repeat(${staff.length}, minmax(170px, 1fr))` }}>
            {/* Header row */}
            <div className="sticky left-0 z-20 border-b border-line bg-white" />
            {staff.map((s) => (
              <div key={s.id} className="flex items-center gap-2 border-b border-l border-line px-3 py-3">
                <Avatar name={s.name} color={s.color} size={30} />
                <div className="min-w-0"><p className="truncate text-sm font-medium">{s.name}{s.id === myStaffId && ' (you)'}</p><p className="truncate text-xs text-muted">{s.title}</p></div>
              </div>
            ))}

            {/* Time gutter */}
            <div className="sticky left-0 z-10 bg-white" style={{ height }}>
              {Array.from({ length: (range.end - range.start) / 60 }, (_, i) => (
                <span key={i} className="absolute mt-1 w-14 pr-2 text-right text-xs text-muted" style={{ top: i * 60 * PX_PER_MIN }}>{minuteLabel(range.start + i * 60)}</span>
              ))}
            </div>

            {/* Staff columns */}
            {staff.map((s) => {
              const appointments = data.appointments.filter((a) => a.staffId === s.id && (showCancelled || a.status !== 'cancelled'));
              return (
                <div key={s.id} className="relative border-l border-line bg-[repeating-linear-gradient(0deg,transparent,transparent_77px,#f4efe8_77px,#f4efe8_78px)]" style={{ height }}>
                  {/* Non-working background, then working shifts as white */}
                  <div className="absolute inset-0 bg-sand/70" />
                  {s.shifts.map((sh, i) => <div key={i} className="absolute inset-x-0 bg-white" style={{ top: y(sh.startMinute), height: (sh.endMinute - sh.startMinute) * PX_PER_MIN }} />)}
                  {s.timeOff.map((t, i) => {
                    // Clamp leave that starts before / ends after this day to the day's edges.
                    const start = Math.max(range.start, localDate(t.startsAt, tz) < date ? 0 : localMinute(t.startsAt, tz));
                    const end = Math.min(range.end, localDate(t.endsAt, tz) > date ? 1440 : localMinute(t.endsAt, tz));
                    return (
                      <div key={i} className="absolute inset-x-0 flex items-start justify-center bg-[repeating-linear-gradient(45deg,#f4efe8,#f4efe8_6px,#ebe5dd_6px,#ebe5dd_12px)] pt-2 text-xs font-medium text-muted" style={{ top: y(start), height: Math.max(0, end - start) * PX_PER_MIN }}>
                        Time off
                      </div>
                    );
                  })}
                  {appointments.map((a) => {
                    const start = localMinute(a.startsAt, tz);
                    const minutes = (new Date(a.endsAt).getTime() - new Date(a.startsAt).getTime()) / 60_000;
                    const muted = a.status === 'cancelled' || a.status === 'no_show';
                    return (
                      <button key={a.itemId} onClick={() => setOpenBooking(a.bookingId)}
                        className={cx('absolute inset-x-1 z-10 overflow-hidden rounded-lg border-l-4 px-2 py-1 text-left text-xs shadow-sm transition hover:z-20 hover:shadow-md', muted && 'opacity-50 line-through')}
                        style={{ top: y(start), height: Math.max(22, minutes * PX_PER_MIN - 2), background: s.color + '22', borderColor: s.color }}>
                        <p className="font-semibold text-ink">{timeOf(a.startsAt, tz)} {a.customerName}</p>
                        <p className="truncate text-ink/70">{a.serviceName}</p>
                        {a.status === 'completed' && <p className="text-success">✓ Completed</p>}
                      </button>
                    );
                  })}
                  {appointments.filter((a) => a.status !== 'cancelled').map((a) => {
                    const buffer = (new Date(a.blockedUntil).getTime() - new Date(a.endsAt).getTime()) / 60_000;
                    if (buffer <= 0) return null;
                    return <div key={a.itemId + 'b'} title="Clean-up buffer" className="absolute inset-x-1 rounded-b-lg" style={{ top: y(localMinute(a.endsAt, tz)), height: buffer * PX_PER_MIN, background: s.color + '10' }} />;
                  })}
                  {isToday && now >= range.start && now <= range.end && (
                    <div className="absolute inset-x-0 z-30 h-0.5 bg-danger" style={{ top: y(now) }}><span className="absolute -left-1 -top-1 size-2.5 rounded-full bg-danger" /></div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {data && data.staff.length === 0 && <p className="mt-4 text-sm text-muted">Add team members to see their columns here.</p>}
      {openBooking && <AppointmentDrawer bookingId={openBooking} onClose={() => setOpenBooking(null)} onChanged={reload} />}
    </>
  );
}
