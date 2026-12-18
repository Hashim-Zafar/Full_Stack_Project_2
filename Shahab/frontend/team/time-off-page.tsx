'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Palmtree, Plus, Trash2 } from 'lucide-react';
import { ApiError, errorMessage } from '../../../shared/frontend/api';
import { addDays, dateTime, fromTimeInput, todayIn } from '../../../shared/frontend/format';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { StaffMember, TimeOff } from '../../../shared/frontend/types';
import { Avatar, Button, Card, EmptyState, ErrorNote, Field, Input, Modal, PageHeader, Select, Spinner, Toggle, useToast } from '../../../shared/frontend/ui';
import { useDashboard } from '../dashboard/dashboard-shell';

/** Leave and blocked time for the next 90 days. */
export function TimeOffPage() {
  const { salonId, salon, can } = useDashboard();
  const today = todayIn(salon.timezone);
  const list = useApi<TimeOff[]>(`/manage/salons/${salonId}/time-off?from=${today}&to=${addDays(today, 90)}`, { auth: true });
  const team = useApi<StaffMember[]>(`/manage/salons/${salonId}/staff`, { auth: true });
  const [open, setOpen] = useState(false);
  const call = useApiClient();
  const toast = useToast();

  async function remove(id: string) {
    try {
      await call(`/manage/salons/${salonId}/time-off/${id}`, { method: 'DELETE' });
      toast('Time off removed');
      list.reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <>
      <PageHeader eyebrow="Workforce" title="Time off" subtitle="Leave, training and blocked time. Customers can't book these times."
        actions={can('manager') && <Button onClick={() => setOpen(true)}><Plus className="size-4" />Add time off</Button>} />
      {list.error && <ErrorNote message={list.error} />}
      {list.loading && !list.data && <Spinner />}
      {list.data?.length === 0 && <EmptyState icon={<Palmtree className="size-5" />} title="No upcoming time off">Everyone is working as scheduled for the next 90 days.</EmptyState>}
      {list.data && list.data.length > 0 && (
        <Card className="divide-y divide-line">
          {list.data.map((t) => {
            const member = team.data?.find((m) => m.id === t.staffId);
            return (
              <div key={t.id} className="flex items-center gap-4 px-5 py-4">
                <Avatar name={t.staffName} color={member?.color} size={36} />
                <div className="flex-1">
                  <p className="font-medium">{t.staffName}</p>
                  <p className="text-sm text-muted">{dateTime(t.startsAt, salon.timezone)} → {dateTime(t.endsAt, salon.timezone)}{t.reason && ` · ${t.reason}`}</p>
                </div>
                {can('manager') && <Button variant="ghost" size="sm" onClick={() => remove(t.id)} aria-label="Remove"><Trash2 className="size-4" /></Button>}
              </div>
            );
          })}
        </Card>
      )}
      {open && <TimeOffForm team={team.data ?? []} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); list.reload(); }} />}
    </>
  );
}

function TimeOffForm({ team, onClose, onSaved }: { team: StaffMember[]; onClose: () => void; onSaved: () => void }) {
  const { salonId, salon } = useDashboard();
  const call = useApiClient();
  const toast = useToast();
  const today = todayIn(salon.timezone);
  const [form, setForm] = useState({ staffId: team[0]?.id ?? '', startDate: today, endDate: today, allDay: true, from: '13:00', to: '15:00', reason: 'Annual leave' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; bookings?: { bookingId: string; reference: string; startsAt: string }[] } | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await call(`/manage/salons/${salonId}/time-off`, {
        method: 'POST',
        body: {
          staffId: form.staffId, startDate: form.startDate, endDate: form.allDay ? form.endDate : form.startDate, reason: form.reason,
          ...(form.allDay ? {} : { startMinute: fromTimeInput(form.from), endMinute: fromTimeInput(form.to) }),
        },
      });
      toast('Time off added');
      onSaved();
    } catch (e) {
      setError({ message: errorMessage(e), bookings: e instanceof ApiError ? (e.details.bookings as never) : undefined });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title="Add time off" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={save} loading={saving} disabled={!form.staffId}>Save</Button></>}>
      <div className="space-y-4">
        <Field label="Professional">{(id) => <Select id={id} value={form.staffId} onChange={(e) => setForm({ ...form, staffId: e.target.value })}>{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select>}</Field>
        <Toggle checked={form.allDay} onChange={(allDay) => setForm({ ...form, allDay })} label="Full day(s)" />
        {form.allDay ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="From">{(id) => <Input id={id} type="date" min={today} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value, endDate: e.target.value > form.endDate ? e.target.value : form.endDate })} />}</Field>
            <Field label="Until (inclusive)">{(id) => <Input id={id} type="date" min={form.startDate} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />}</Field>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            <Field label="Date">{(id) => <Input id={id} type="date" min={today} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />}</Field>
            <Field label="From">{(id) => <Input id={id} type="time" step={900} value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} />}</Field>
            <Field label="To">{(id) => <Input id={id} type="time" step={900} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />}</Field>
          </div>
        )}
        <Field label="Reason (internal)">{(id) => <Input id={id} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} maxLength={200} />}</Field>
        {error && (
          <div>
            <ErrorNote message={error.message} />
            {error.bookings && (
              <ul className="mt-2 space-y-1 text-sm">
                {error.bookings.map((b) => (
                  <li key={b.bookingId}>• <Link className="underline" href={`/dashboard/${salonId}/appointments?focus=${b.bookingId}`}>{b.reference}</Link> — {dateTime(b.startsAt, salon.timezone)}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
