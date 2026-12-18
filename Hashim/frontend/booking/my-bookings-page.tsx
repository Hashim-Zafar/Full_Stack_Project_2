'use client';
import Link from 'next/link';
import { useState } from 'react';
import { BellRing, CalendarDays, Star, X } from 'lucide-react';
import { RequireAuth } from '../../../Bilal/frontend/auth/require-auth';
import { ReviewDialog } from '../../../Bilal/frontend/engagement/review-dialog';
import { errorMessage } from '../../../shared/frontend/api';
import { calendarDate, dateTime, money, timeOf } from '../../../shared/frontend/format';
import { STATUS_LABEL, STATUS_TONE } from '../../../shared/frontend/status';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { MyBooking, WaitlistEntry } from '../../../shared/frontend/types';
import { Badge, Button, Card, EmptyState, ErrorNote, LinkButton, Modal, PageHeader, Segmented, Skeleton, Textarea, Stars, useToast } from '../../../shared/frontend/ui';
import { RescheduleDialog } from './reschedule-dialog';

export function MyBookingsPage() {
  return (
    <RequireAuth message="Sign in to see and manage your appointments.">
      <MyBookings />
    </RequireAuth>
  );
}

function MyBookings() {
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const bookings = useApi<MyBooking[]>(`/me/bookings?scope=${scope}`, { auth: true });
  const waitlist = useApi<WaitlistEntry[]>('/me/waitlist', { auth: true });
  const call = useApiClient();
  const toast = useToast();

  async function leave(id: string) {
    try {
      await call(`/waitlist/${id}`, { method: 'DELETE' });
      waitlist.reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <PageHeader title="My bookings" actions={<Segmented value={scope} onChange={setScope} options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }]} />} />

      {scope === 'upcoming' && waitlist.data && waitlist.data.length > 0 && (
        <Card className="mb-6 p-5">
          <p className="mb-3 flex items-center gap-2 font-semibold"><BellRing className="size-4 text-brand" />Waitlist</p>
          <ul className="space-y-2 text-sm">
            {waitlist.data.map((w) => (
              <li key={w.id} className="flex items-center gap-3">
                <span className="flex-1"><b>{w.serviceName}</b> at <Link href={`/salons/${w.salonSlug}`} className="underline">{w.salonName}</Link> · {calendarDate(w.date).long}</span>
                {w.status === 'notified' ? <Badge tone="success">Slot opened — book now</Badge> : <Badge>Waiting</Badge>}
                <button onClick={() => leave(w.id)} className="text-muted hover:text-ink" aria-label="Leave waitlist"><X className="size-4" /></button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {bookings.error && <ErrorNote message={bookings.error} onRetry={bookings.reload} />}
      {bookings.loading && !bookings.data && <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}</div>}
      {bookings.data?.length === 0 && (
        <EmptyState icon={<CalendarDays className="size-5" />} title={scope === 'upcoming' ? 'No upcoming appointments' : 'No past appointments'} action={<LinkButton href="/search">Find a salon</LinkButton>}>
          {scope === 'upcoming' ? 'When you book, your appointments appear here.' : 'Your visit history will show up here.'}
        </EmptyState>
      )}
      <div className="space-y-4">
        {bookings.data?.map((b) => <BookingCard key={b.id} booking={b} onChanged={bookings.reload} />)}
      </div>
    </div>
  );
}

function BookingCard({ booking: b, onChanged }: { booking: MyBooking; onChanged: () => void }) {
  const call = useApiClient();
  const toast = useToast();
  const [dialog, setDialog] = useState<'cancel' | 'reschedule' | 'review' | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const tz = b.salon.timezone;
  const d = new Date(b.startsAt);
  const hoursUntil = (d.getTime() - Date.now()) / 3_600_000;
  const canChange = b.status === 'confirmed' && hoursUntil >= b.salon.cancellationNoticeHours;
  const local = calendarDate(new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d));

  async function cancel() {
    setBusy(true);
    try {
      await call(`/bookings/${b.id}/cancel`, { method: 'POST', body: { reason } });
      toast('Booking cancelled. The salon has been notified.');
      setDialog(null);
      onChanged();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row">
      <div className="flex w-20 shrink-0 flex-col items-center justify-center rounded-2xl py-3 text-white" style={{ background: b.salon.accentColor }}>
        <span className="text-xs uppercase">{local.month}</span>
        <span className="font-display text-3xl font-semibold leading-none">{local.day}</span>
        <span className="text-xs">{local.weekday}</span>
      </div>
      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/bookings/${b.id}`} className="font-display text-xl font-semibold hover:underline">{b.salon.name}</Link>
          <Badge tone={STATUS_TONE[b.status]}>{STATUS_LABEL[b.status]}</Badge>
        </div>
        <p className="text-sm text-muted">{timeOf(b.startsAt, tz)} · {b.salon.area}, {b.salon.city} · {b.reference}</p>
        <p className="mt-2 text-sm">{b.items.map((i) => `${i.serviceName} (${i.staffName})`).join(' → ')}</p>
        <p className="mt-1 text-sm font-medium">{money(b.totalPrice, b.currency)}</p>
        {b.status === 'cancelled' && b.cancelledBy === 'salon' && <p className="mt-2 text-sm text-danger">Cancelled by the salon{b.cancellationReason ? `: ${b.cancellationReason}` : ''}</p>}
        {b.status === 'confirmed' && !canChange && <p className="mt-2 text-xs text-muted">Online changes closed {b.salon.cancellationNoticeHours}h before the appointment — please call the salon.</p>}
      </div>
      <div className="flex flex-wrap items-start gap-2 sm:flex-col sm:items-end">
        {canChange && <Button size="sm" variant="secondary" onClick={() => setDialog('reschedule')}>Reschedule</Button>}
        {canChange && <Button size="sm" variant="danger" onClick={() => setDialog('cancel')}>Cancel</Button>}
        {b.status === 'completed' && !b.review && <Button size="sm" onClick={() => setDialog('review')}><Star className="size-4" />Leave a review</Button>}
        {b.review && <span className="flex items-center gap-1 text-xs text-muted">Your rating <Stars value={b.review.rating} size={12} /></span>}
        {(b.status === 'completed' || b.status === 'cancelled') && <LinkButton size="sm" variant="ghost" href={`/salons/${b.salon.slug}/book?services=${b.items.map((i) => i.serviceId).join(',')}`}>Book again</LinkButton>}
      </div>

      <Modal open={dialog === 'cancel'} onClose={() => setDialog(null)} title="Cancel appointment?"
        footer={<><Button variant="ghost" onClick={() => setDialog(null)}>Keep it</Button><Button variant="danger" loading={busy} onClick={cancel}>Cancel appointment</Button></>}>
        <p className="text-sm">{b.salon.name} · {dateTime(b.startsAt, tz)}</p>
        <Textarea className="mt-4" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Reason (optional) — helps the salon" />
      </Modal>
      {dialog === 'reschedule' && (
        <RescheduleDialog booking={b} timezone={tz} endpoint={`/bookings/${b.id}/reschedule`} open onClose={() => setDialog(null)} onDone={onChanged} />
      )}
      <ReviewDialog bookingId={b.id} salonName={b.salon.name} open={dialog === 'review'} onClose={() => setDialog(null)} onSaved={onChanged} />
    </Card>
  );
}
