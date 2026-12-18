'use client';
import { useState } from 'react';
import { errorMessage } from '../../../shared/frontend/api';
import { useApiClient } from '../../../shared/frontend/use-api';
import type { ManagedSalon, OpeningHours } from '../../../shared/frontend/types';
import { Button, Card, ErrorNote, Field, Input, PageHeader, Select, Textarea, useToast } from '../../../shared/frontend/ui';
import { RoleGate, useDashboard } from '../dashboard/dashboard-shell';
import { HoursEditor } from './hours-editor';

export function SettingsPage() {
  return (
    <RoleGate min="manager">
      <Settings />
    </RoleGate>
  );
}

/** Business profile, opening hours and online-booking policy. */
function Settings() {
  const { salonId, salon, reloadSalon, can } = useDashboard();
  const call = useApiClient();
  const toast = useToast();
  const [profile, setProfile] = useState(pickProfile(salon));
  const [policy, setPolicy] = useState(pickPolicy(salon));
  const [hours, setHours] = useState<OpeningHours[]>(salon.hours);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ section: string; message: string } | null>(null);

  async function run(section: string, action: () => Promise<unknown>, done: string) {
    setBusy(section);
    setError(null);
    try {
      await action();
      toast(done);
      reloadSalon();
    } catch (e) {
      setError({ section, message: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  const saveProfile = () => run('profile', () => call(`/manage/salons/${salonId}`, { method: 'PATCH', body: profile }), 'Profile saved');
  const savePolicy = () => run('policy', () => call(`/manage/salons/${salonId}`, { method: 'PATCH', body: policy }), 'Booking rules saved');
  const saveHours = () => run('hours', () => call(`/manage/salons/${salonId}/hours`, { method: 'PUT', body: { hours } }), 'Opening hours saved');
  const toggleLive = () => run('status', () => call(`/manage/salons/${salonId}/${salon.status === 'published' ? 'unpublish' : 'publish'}`, { method: 'POST' }), salon.status === 'published' ? 'Salon hidden from the marketplace' : 'Salon is live');
  const err = (s: string) => error?.section === s && <ErrorNote message={error.message} />;

  return (
    <>
      <PageHeader eyebrow="Settings" title="Salon settings" />
      <div className="space-y-6">
        <Card className="p-6">
          <h2 className="mb-4 text-xl font-semibold">Business profile</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">{(id) => <Input id={id} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />}</Field>
            <Field label="Tagline">{(id) => <Input id={id} value={profile.tagline} onChange={(e) => setProfile({ ...profile, tagline: e.target.value })} />}</Field>
            <Field label="About" className="sm:col-span-2">{(id) => <Textarea id={id} value={profile.description} onChange={(e) => setProfile({ ...profile, description: e.target.value })} />}</Field>
            <Field label="Phone">{(id) => <Input id={id} value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />}</Field>
            <Field label="Notification email">{(id) => <Input id={id} type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />}</Field>
            <Field label="Address">{(id) => <Input id={id} value={profile.addressLine} onChange={(e) => setProfile({ ...profile, addressLine: e.target.value })} />}</Field>
            <Field label="Area">{(id) => <Input id={id} value={profile.area} onChange={(e) => setProfile({ ...profile, area: e.target.value })} />}</Field>
            <Field label="City">{(id) => <Input id={id} value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} />}</Field>
            <Field label="Brand colour">{(id) => <Input id={id} type="color" value={profile.accentColor} onChange={(e) => setProfile({ ...profile, accentColor: e.target.value })} className="h-11 p-1" />}</Field>
          </div>
          <div className="mt-4 space-y-3">{err('profile')}<Button onClick={saveProfile} loading={busy === 'profile'}>Save profile</Button></div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-1 text-xl font-semibold">Opening hours</h2>
          <p className="mb-4 text-sm text-muted">Changes are refused if a team member&apos;s shift would fall outside the new hours.</p>
          <HoursEditor value={hours} onChange={setHours} />
          <div className="mt-4 space-y-3">{err('hours')}<Button onClick={saveHours} loading={busy === 'hours'}>Save hours</Button></div>
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 text-xl font-semibold">Online booking rules</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Time-slot interval" hint="How often a start time is offered.">{(id) => (
              <Select id={id} value={policy.slotIntervalMinutes} onChange={(e) => setPolicy({ ...policy, slotIntervalMinutes: Number(e.target.value) })}>
                {[5, 10, 15, 20, 30, 60].map((m) => <option key={m} value={m}>Every {m} minutes</option>)}
              </Select>
            )}</Field>
            <Field label="Minimum notice (minutes)" hint="Latest a client can book before a slot.">{(id) => <Input id={id} type="number" min={0} max={10080} value={policy.minLeadMinutes} onChange={(e) => setPolicy({ ...policy, minLeadMinutes: Number(e.target.value) })} />}</Field>
            <Field label="Book up to (days ahead)">{(id) => <Input id={id} type="number" min={1} max={365} value={policy.maxAdvanceDays} onChange={(e) => setPolicy({ ...policy, maxAdvanceDays: Number(e.target.value) })} />}</Field>
            <Field label="Free cancellation until (hours before)" hint="After this, clients must call to cancel or reschedule.">{(id) => <Input id={id} type="number" min={0} max={168} value={policy.cancellationNoticeHours} onChange={(e) => setPolicy({ ...policy, cancellationNoticeHours: Number(e.target.value) })} />}</Field>
          </div>
          <div className="mt-4 space-y-3">{err('policy')}<Button onClick={savePolicy} loading={busy === 'policy'}>Save rules</Button></div>
        </Card>

        {can('owner') && (
          <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <h2 className="text-xl font-semibold">Marketplace visibility</h2>
              <p className="text-sm text-muted">{salon.status === 'published' ? 'Your salon is live and accepting online bookings.' : 'Your salon is a draft and hidden from customers.'}</p>
              {err('status')}
            </div>
            <Button variant={salon.status === 'published' ? 'danger' : 'brand'} onClick={toggleLive} loading={busy === 'status'}>{salon.status === 'published' ? 'Unpublish' : 'Publish'}</Button>
          </Card>
        )}
      </div>
    </>
  );
}

const pickProfile = (s: ManagedSalon) => ({ name: s.name, tagline: s.tagline, description: s.description, phone: s.phone, email: s.email, addressLine: s.addressLine, area: s.area, city: s.city, accentColor: s.accentColor });
const pickPolicy = (s: ManagedSalon) => ({ slotIntervalMinutes: s.slotIntervalMinutes, minLeadMinutes: s.minLeadMinutes, maxAdvanceDays: s.maxAdvanceDays, cancellationNoticeHours: s.cancellationNoticeHours });
