'use client';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ListChecks } from 'lucide-react';
import { useDashboard } from '../../../Shahab/frontend/dashboard/dashboard-shell';
import { addDays, dateTime, money, todayIn } from '../../../shared/frontend/format';
import { STATUS_LABEL, STATUS_TONE } from '../../../shared/frontend/status';
import { useApi } from '../../../shared/frontend/use-api';
import type { BookingStatus, SalonBooking, StaffMember } from '../../../shared/frontend/types';
import { Badge, Card, EmptyState, ErrorNote, Input, PageHeader, Select, Spinner } from '../../../shared/frontend/ui';
import { AppointmentDrawer } from './appointment-drawer';

/** Filterable list of appointments for any date range. */
export function AppointmentsPage() {
  const { salonId, salon } = useDashboard();
  const tz = salon.timezone;
  const focus = useSearchParams().get('focus');
  const [from, setFrom] = useState(todayIn(tz));
  const [to, setTo] = useState(addDays(todayIn(tz), 7));
  const [status, setStatus] = useState<BookingStatus | ''>('');
  const [staffId, setStaffId] = useState('');
  const [open, setOpen] = useState<string | null>(focus);
  useEffect(() => {
    setOpen(focus);
  }, [focus]);

  const query = new URLSearchParams({ from, to, ...(status ? { status } : {}), ...(staffId ? { staffId } : {}) });
  const list = useApi<SalonBooking[]>(`/manage/salons/${salonId}/bookings?${query}`, { auth: true });
  const team = useApi<StaffMember[]>(`/manage/salons/${salonId}/staff`, { auth: true });

  return (
    <>
      <PageHeader eyebrow="Appointments" title="Appointments" subtitle="Search, filter and manage every booking." />
      <Card className="mb-5 flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">From<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 w-40" /></label>
        <label className="text-sm">To<Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="mt-1 w-40" /></label>
        <label className="text-sm">Status
          <Select value={status} onChange={(e) => setStatus(e.target.value as BookingStatus | '')} className="mt-1 w-40">
            <option value="">All</option>
            {(Object.keys(STATUS_LABEL) as BookingStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </Select>
        </label>
        <label className="text-sm">Professional
          <Select value={staffId} onChange={(e) => setStaffId(e.target.value)} className="mt-1 w-48">
            <option value="">Everyone</option>
            {team.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </label>
        {list.data && <span className="ml-auto text-sm text-muted">{list.data.length} appointment{list.data.length === 1 ? '' : 's'}</span>}
      </Card>
      {list.error && <ErrorNote message={list.error} />}
      {list.loading && !list.data && <Spinner />}
      {list.data?.length === 0 && <EmptyState icon={<ListChecks className="size-5" />} title="No appointments in this range" />}
      {list.data && list.data.length > 0 && (
        <Card className="divide-y divide-line">
          {list.data.map((b) => (
            <button key={b.id} onClick={() => setOpen(b.id)} className="flex w-full flex-wrap items-center gap-4 px-5 py-4 text-left hover:bg-sand/40">
              <span className="w-44 text-sm font-medium">{dateTime(b.startsAt, tz)}</span>
              <span className="min-w-40 flex-1"><span className="block font-medium">{b.customer.name}</span><span className="text-xs text-muted">{b.reference}</span></span>
              <span className="min-w-48 flex-1 text-sm text-muted">{b.items.map((i) => `${i.serviceName} · ${i.staffName}`).join(', ')}</span>
              <span className="w-24 text-right text-sm font-medium">{money(b.totalPrice, b.currency)}</span>
              <Badge tone={STATUS_TONE[b.status]}>{STATUS_LABEL[b.status]}</Badge>
            </button>
          ))}
        </Card>
      )}
      {open && <AppointmentDrawer bookingId={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
    </>
  );
}
