'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, CalendarClock, CircleCheck, Circle, Rocket, Star, TrendingUp, Users, Wallet } from 'lucide-react';
import { errorMessage } from '../../../shared/frontend/api';
import { calendarDate, money, percent } from '../../../shared/frontend/format';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { Analytics, Checklist } from '../../../shared/frontend/types';
import { Avatar, Button, Card, ErrorNote, PageHeader, Segmented, Skeleton, useToast } from '../../../shared/frontend/ui';
import { useDashboard } from './dashboard-shell';

export function OverviewPage() {
  const { salonId, salon, can } = useDashboard();
  const [days, setDays] = useState(30);
  const checklist = useApi<Checklist>(`/manage/salons/${salonId}/launch-checklist`, { auth: true });
  const analytics = useApi<Analytics>(can('manager') ? `/manage/salons/${salonId}/analytics?days=${days}` : null, { auth: true });

  return (
    <>
      <PageHeader eyebrow="Overview" title={`Good to see you`} subtitle={`${salon.name} · ${salon.area ? salon.area + ', ' : ''}${salon.city}`}
        actions={can('manager') && <Segmented value={days} onChange={setDays} options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }]} />} />

      {checklist.data && salon.status !== 'published' && <LaunchChecklist checklist={checklist.data} onPublished={checklist.reload} />}

      {!can('manager') && (
        <Card className="p-6">
          <p className="font-medium">Welcome to the team dashboard.</p>
          <p className="mt-1 text-sm text-muted">Use the calendar to see your appointments for the day. Analytics are visible to managers and owners.</p>
          <Link href={`/dashboard/${salonId}/calendar`} className="mt-4 inline-flex items-center gap-1 text-sm font-medium">Open calendar <ArrowRight className="size-4" /></Link>
        </Card>
      )}

      {analytics.error && <ErrorNote message={analytics.error} onRetry={analytics.reload} />}
      {analytics.loading && !analytics.data && can('manager') && <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>}
      {analytics.data && <AnalyticsView data={analytics.data} />}
    </>
  );
}

function AnalyticsView({ data }: { data: Analytics }) {
  const { totals, currency } = data;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<Wallet />} label="Revenue (completed)" value={money(totals.revenue, currency)} sub={`Avg ticket ${money(totals.averageTicket, currency)}`} />
        <Stat icon={<CalendarClock />} label="Appointments" value={String(totals.bookings)} sub={`${totals.completed} completed · ${data.upcoming.bookings} upcoming (7d)`} />
        <Stat icon={<Users />} label="Clients" value={String(totals.clients)} sub={`${totals.newClients} new · ${totals.returningClients} returning`} />
        <Stat icon={<Star />} label="Rating" value={data.rating.count ? data.rating.average.toFixed(2) : '—'} sub={`${data.rating.count} verified reviews`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="p-6">
          <div className="flex items-baseline justify-between">
            <h3 className="text-lg font-semibold">Revenue & bookings</h3>
            <span className="text-sm text-muted">Expected next 7 days: <b className="text-ink">{money(data.upcoming.expectedRevenue, currency)}</b></span>
          </div>
          <BarChart series={data.series} currency={currency} />
          <div className="mt-4 flex gap-6 text-sm">
            <span>Cancellation rate <b>{percent(totals.cancellationRate)}</b></span>
            <span>No-show rate <b>{percent(totals.noShowRate)}</b></span>
          </div>
        </Card>
        <Card className="p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold"><TrendingUp className="size-4" />Top services</h3>
          {data.topServices.length === 0 && <p className="text-sm text-muted">No bookings in this period yet.</p>}
          <ol className="space-y-3">
            {data.topServices.map((s, i) => (
              <li key={s.serviceId} className="flex items-center gap-3 text-sm">
                <span className="grid size-6 place-items-center rounded-full bg-sand text-xs font-semibold">{i + 1}</span>
                <span className="flex-1">{s.name}</span>
                <span className="text-muted">{s.count}×</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <Card className="p-6">
        <h3 className="text-lg font-semibold">Team utilisation</h3>
        <p className="text-sm text-muted">Booked minutes ÷ scheduled minutes (shifts minus leave).</p>
        <div className="mt-5 space-y-4">
          {data.staff.map((s) => (
            <div key={s.id} className="flex items-center gap-4">
              <Avatar name={s.name} color={s.color} size={34} />
              <div className="flex-1">
                <div className="flex justify-between text-sm"><span className="font-medium">{s.name}</span><span>{percent(s.utilisation)} · {s.appointments} appts · {money(s.revenue, currency)}</span></div>
                <div className="mt-1.5 h-2 rounded-full bg-sand"><div className="h-full rounded-full transition-all" style={{ width: percent(s.utilisation), background: s.color }} /></div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-sm text-muted [&_svg]:size-4">{icon}{label}</div>
      <p className="mt-2 font-display text-3xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted">{sub}</p>
    </Card>
  );
}

/** Dependency-free SVG bar chart: bars = revenue, dots = number of bookings. */
function BarChart({ series, currency }: { series: Analytics['series']; currency: string }) {
  const maxRevenue = Math.max(1, ...series.map((s) => s.revenue));
  const maxBookings = Math.max(1, ...series.map((s) => s.bookings));
  const w = 100 / series.length;
  return (
    <div className="mt-6">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-48 w-full overflow-visible">
        {[0.25, 0.5, 0.75].map((y) => <line key={y} x1="0" x2="100" y1={40 - y * 38} y2={40 - y * 38} stroke="#ebe5dd" strokeWidth="0.15" />)}
        {series.map((s, i) => (
          <g key={s.date}>
            <rect x={i * w + w * 0.18} width={w * 0.64} y={40 - (s.revenue / maxRevenue) * 38} height={(s.revenue / maxRevenue) * 38} rx="0.4" fill="#6d28d9" opacity="0.85">
              <title>{`${calendarDate(s.date).long}: ${money(s.revenue, currency)}, ${s.bookings} bookings`}</title>
            </rect>
            {s.bookings > 0 && <circle cx={i * w + w / 2} cy={40 - (s.bookings / maxBookings) * 38} r="0.7" fill="#17131c" />}
          </g>
        ))}
      </svg>
      <div className="mt-2 flex justify-between text-xs text-muted">
        <span>{calendarDate(series[0].date).day} {calendarDate(series[0].date).month}</span>
        <span className="flex items-center gap-3"><span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-brand" />Revenue</span><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-ink" />Bookings</span></span>
        <span>{calendarDate(series[series.length - 1].date).day} {calendarDate(series[series.length - 1].date).month}</span>
      </div>
    </div>
  );
}

function LaunchChecklist({ checklist, onPublished }: { checklist: Checklist; onPublished: () => void }) {
  const { salonId, reloadSalon, can } = useDashboard();
  const call = useApiClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const links: Record<string, string> = { profile: 'settings', hours: 'settings', services: 'services', team: 'team', bookable: 'team' };

  async function publish() {
    setBusy(true);
    try {
      await call(`/manage/salons/${salonId}/publish`, { method: 'POST' });
      toast('Your salon is live on Velora!');
      reloadSalon();
      onPublished();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mb-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-brand-soft px-6 py-5">
        <div className="flex items-center gap-3">
          <Rocket className="size-6 text-brand" />
          <div><p className="font-semibold">Get ready to go live</p><p className="text-sm text-muted">Your salon is a draft and hidden from customers.</p></div>
        </div>
        {can('owner') && <Button variant="brand" disabled={!checklist.ready} loading={busy} onClick={publish}>Publish salon</Button>}
      </div>
      <ul className="grid gap-1 p-4 sm:grid-cols-2">
        {checklist.items.map((item) => (
          <li key={item.key}>
            <Link href={`/dashboard/${salonId}/${links[item.key]}`} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-sand">
              {item.done ? <CircleCheck className="size-5 text-success" /> : <Circle className="size-5 text-line" />}
              <span className={item.done ? 'text-muted line-through' : ''}>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
