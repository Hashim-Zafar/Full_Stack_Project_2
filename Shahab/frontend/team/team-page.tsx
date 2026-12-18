'use client';
import { useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { ApiError, errorMessage } from '../../../shared/frontend/api';
import { WEEKDAYS, dateTime, fromTimeInput, minuteLabel, toTimeInput } from '../../../shared/frontend/format';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { ManagedService, Shift, StaffMember } from '../../../shared/frontend/types';
import { Avatar, Badge, Button, Card, EmptyState, ErrorNote, Field, Input, Modal, PageHeader, Segmented, Spinner, Textarea, Toggle, cx, useToast } from '../../../shared/frontend/ui';
import { useDashboard } from '../dashboard/dashboard-shell';

const COLORS = ['#8b5cf6', '#ec4899', '#14b8a6', '#f59e0b', '#0ea5e9', '#22c55e', '#ef4444', '#6366f1'];
const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Team members with their specialisations and weekly schedule. */
export function TeamPage() {
  const { salonId, can } = useDashboard();
  const team = useApi<StaffMember[]>(`/manage/salons/${salonId}/staff`, { auth: true });
  const services = useApi<ManagedService[]>(`/manage/salons/${salonId}/services`, { auth: true });
  const [editing, setEditing] = useState<StaffMember | 'new' | null>(null);

  return (
    <>
      <PageHeader eyebrow="Workforce" title="Team & hours" subtitle="Who works here, what they do, and when they're available."
        actions={can('manager') && <Button onClick={() => setEditing('new')}><Plus className="size-4" />Add professional</Button>} />
      {team.error && <ErrorNote message={team.error} />}
      {team.loading && !team.data && <Spinner />}
      {team.data?.length === 0 && (
        <EmptyState icon={<Users className="size-5" />} title="No team members yet" action={can('manager') && <Button onClick={() => setEditing('new')}>Add a professional</Button>}>
          Add the people who perform services, then set their working hours.
        </EmptyState>
      )}

      {team.data && team.data.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-5 py-3 font-medium">Professional</th>
                {ORDER.map((d) => <th key={d} className="px-2 py-3 text-center font-medium">{WEEKDAYS[d].slice(0, 3)}</th>)}
                <th className="px-5 py-3 text-right font-medium">Services</th>
              </tr>
            </thead>
            <tbody>
              {team.data.map((m) => (
                <tr key={m.id} onClick={() => can('manager') && setEditing(m)} className={cx('border-b border-line last:border-0', can('manager') && 'cursor-pointer hover:bg-sand/40')}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={m.name} color={m.color} size={36} />
                      <div><p className="font-medium">{m.name} {!m.isActive && <Badge tone="warning">Inactive</Badge>}</p><p className="text-xs text-muted">{m.title}</p></div>
                    </div>
                  </td>
                  {ORDER.map((d) => {
                    const shifts = m.shifts.filter((s) => s.weekday === d);
                    return (
                      <td key={d} className="px-2 py-3 text-center text-xs">
                        {shifts.length ? shifts.map((s, i) => <div key={i} className="whitespace-nowrap rounded-md px-1 py-0.5" style={{ background: m.color + '1f' }}>{minuteLabel(s.startMinute)}–{minuteLabel(s.endMinute)}</div>) : <span className="text-muted">—</span>}
                      </td>
                    );
                  })}
                  <td className="px-5 py-3 text-right">{m.serviceIds.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {editing && (
        <StaffEditor member={editing === 'new' ? null : editing} services={services.data ?? []} onClose={() => setEditing(null)}
          onSaved={() => { team.reload(); setEditing(null); }} />
      )}
    </>
  );
}

function StaffEditor({ member, services, onClose, onSaved }: { member: StaffMember | null; services: ManagedService[]; onClose: () => void; onSaved: () => void }) {
  const { salonId, salon } = useDashboard();
  const call = useApiClient();
  const toast = useToast();
  const [tab, setTab] = useState<'profile' | 'services' | 'hours'>('profile');
  const [profile, setProfile] = useState({
    name: member?.name ?? '', title: member?.title ?? 'Stylist', email: member?.email ?? '', phone: member?.phone ?? '', bio: member?.bio ?? '',
    color: member?.color ?? COLORS[Math.floor(Math.random() * COLORS.length)], isActive: member?.isActive ?? true,
  });
  const [serviceIds, setServiceIds] = useState<string[]>(member?.serviceIds ?? []);
  const [shifts, setShifts] = useState<Shift[]>(member?.shifts ?? salon.hours.map((h) => ({ weekday: h.weekday, startMinute: h.opensAt, endMinute: h.closesAt })));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; bookings?: { reference: string; startsAt: string }[] } | null>(null);
  // Remembers a newly created member so a retry after a shift error updates it instead of creating a duplicate.
  const [savedId, setSavedId] = useState(member?.id ?? null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const body = { ...profile, email: profile.email || null, phone: profile.phone || null, serviceIds };
      const saved = savedId
        ? await call<StaffMember>(`/manage/salons/${salonId}/staff/${savedId}`, { method: 'PATCH', body })
        : await call<StaffMember>(`/manage/salons/${salonId}/staff`, { method: 'POST', body });
      setSavedId(saved.id);
      await call(`/manage/salons/${salonId}/staff/${saved.id}/shifts`, { method: 'PUT', body: { shifts } });
      toast(member ? 'Changes saved' : `${profile.name} added to the team`);
      onSaved();
    } catch (e) {
      setError({ message: errorMessage(e), bookings: e instanceof ApiError ? (e.details.bookings as never) : undefined });
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!member || !confirm(`Remove ${member.name}? People with booking history are deactivated instead.`)) return;
    try {
      await call(`/manage/salons/${salonId}/staff/${member.id}`, { method: 'DELETE' });
      toast('Team member removed');
      onSaved();
    } catch (e) {
      setError({ message: errorMessage(e), bookings: e instanceof ApiError ? (e.details.bookings as never) : undefined });
    }
  }

  return (
    <Modal open onClose={onClose} title={member ? member.name : 'New professional'} wide
      footer={<>
        {member && <Button variant="danger" className="mr-auto" onClick={remove}><Trash2 className="size-4" />Remove</Button>}
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={save} loading={saving} disabled={profile.name.trim().length < 2}>Save</Button>
      </>}>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'profile', label: 'Profile' }, { value: 'services', label: `Services (${serviceIds.length})` }, { value: 'hours', label: 'Working hours' }]} />
      <div className="mt-5">
        {tab === 'profile' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">{(id) => <Input id={id} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} autoFocus />}</Field>
            <Field label="Job title">{(id) => <Input id={id} value={profile.title} onChange={(e) => setProfile({ ...profile, title: e.target.value })} />}</Field>
            <Field label="Email (optional)">{(id) => <Input id={id} type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />}</Field>
            <Field label="Phone (optional)">{(id) => <Input id={id} value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />}</Field>
            <Field label="Short bio" className="sm:col-span-2">{(id) => <Textarea id={id} value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} maxLength={600} />}</Field>
            <div>
              <p className="mb-2 text-sm font-medium">Calendar colour</p>
              <div className="flex gap-2">{COLORS.map((c) => <button key={c} type="button" onClick={() => setProfile({ ...profile, color: c })} aria-label={c} className={cx('size-7 rounded-full ring-offset-2', profile.color === c && 'ring-2 ring-ink')} style={{ background: c }} />)}</div>
            </div>
            <div className="flex items-end"><Toggle checked={profile.isActive} onChange={(v) => setProfile({ ...profile, isActive: v })} label="Active (bookable)" /></div>
          </div>
        )}
        {tab === 'services' && (
          <div className="grid gap-2 sm:grid-cols-2">
            {services.map((s) => {
              const on = serviceIds.includes(s.id);
              return (
                <label key={s.id} className={cx('flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition', on ? 'border-ink bg-sand/50' : 'border-line')}>
                  <input type="checkbox" checked={on} onChange={() => setServiceIds(on ? serviceIds.filter((x) => x !== s.id) : [...serviceIds, s.id])} className="size-4 accent-ink" />
                  <span className="flex-1">{s.name}<span className="block text-xs text-muted">{s.categoryName}</span></span>
                </label>
              );
            })}
            {!services.length && <p className="text-sm text-muted">Create services first.</p>}
          </div>
        )}
        {tab === 'hours' && <ShiftEditor shifts={shifts} onChange={setShifts} />}
      </div>
      {error && (
        <div className="mt-4">
          <ErrorNote message={error.message} />
          {error.bookings && <ul className="mt-2 space-y-1 text-sm">{error.bookings.map((b) => <li key={b.reference}>• {b.reference} — {dateTime(b.startsAt, salon.timezone)}</li>)}</ul>}
        </div>
      )}
    </Modal>
  );
}

/** Weekly shifts with support for split shifts (several blocks per day). */
function ShiftEditor({ shifts, onChange }: { shifts: Shift[]; onChange: (s: Shift[]) => void }) {
  const { salon } = useDashboard();
  const update = (index: number, patch: Partial<Shift>) => onChange(shifts.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">Shifts must fall within opening hours. Add a second block on a day for a split shift.</p>
      {ORDER.map((weekday) => {
        const open = salon.hours.find((h) => h.weekday === weekday);
        const rows = shifts.map((s, i) => ({ s, i })).filter(({ s }) => s.weekday === weekday);
        return (
          <div key={weekday} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-4 py-3">
            <span className="w-24 text-sm font-medium">{WEEKDAYS[weekday]}</span>
            {!open ? <span className="text-sm text-muted">Salon closed</span> : (
              <>
                {rows.length === 0 && <span className="text-sm text-muted">Day off</span>}
                {rows.map(({ s, i }) => (
                  <span key={i} className="flex items-center gap-1">
                    <Input type="time" step={900} value={toTimeInput(s.startMinute)} onChange={(e) => update(i, { startMinute: fromTimeInput(e.target.value) })} className="w-28 py-1.5" />
                    –
                    <Input type="time" step={900} value={toTimeInput(s.endMinute)} onChange={(e) => update(i, { endMinute: fromTimeInput(e.target.value) })} className="w-28 py-1.5" />
                    <button type="button" onClick={() => onChange(shifts.filter((_, j) => j !== i))} className="rounded-full p-1 text-muted hover:bg-sand" aria-label="Remove shift"><Trash2 className="size-4" /></button>
                  </span>
                ))}
                <Button type="button" size="sm" variant="ghost" onClick={() => onChange([...shifts, { weekday, startMinute: open.opensAt, endMinute: open.closesAt }])}><Plus className="size-4" />Add</Button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
