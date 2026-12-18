'use client';
import { useState } from 'react';
import { Ban, CalendarClock, CircleCheck, Mail, Phone, UserX } from 'lucide-react';
import { useDashboard } from '../../../Shahab/frontend/dashboard/dashboard-shell';
import { errorMessage } from '../../../shared/frontend/api';
import { dateTime, duration, money, timeOf } from '../../../shared/frontend/format';
import { STATUS_LABEL, STATUS_TONE } from '../../../shared/frontend/status';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { BookingDetail } from '../../../shared/frontend/types';
import { Badge, Button, ErrorNote, Field, Modal, Spinner, Textarea, useToast } from '../../../shared/frontend/ui';
import { RescheduleDialog } from '../booking/reschedule-dialog';

const QUICK_REASONS = ['Stylist is unwell', 'Power outage at the salon', 'Emergency closure', 'Equipment failure'];

/** Appointment details with the salon-side actions: complete, no-show, reschedule, emergency cancel. */
export function AppointmentDrawer({ bookingId, onClose, onChanged }: { bookingId: string; onClose: () => void; onChanged: () => void }) {
  const { salonId, salon } = useDashboard();
  const { data: b, error, reload } = useApi<BookingDetail>(`/bookings/${bookingId}`, { auth: true });
  const call = useApiClient();
  const toast = useToast();
  const [mode, setMode] = useState<'view' | 'cancel' | 'reschedule'>('view');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const tz = salon.timezone;

  async function act(action: 'complete' | 'no-show' | 'cancel', message: string) {
    setBusy(action);
    setActionError('');
    try {
      await call(`/manage/salons/${salonId}/bookings/${bookingId}/${action}`, { method: 'POST', body: action === 'cancel' ? { reason } : {} });
      toast(message);
      setMode('view');
      reload();
      onChanged();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const started = b ? new Date(b.startsAt) <= new Date() : false;

  return (
    <Modal open onClose={onClose} title={b ? `${b.customer.fullName} · ${b.reference}` : 'Appointment'} wide>
      {error && <ErrorNote message={error} />}
      {!b ? <Spinner /> : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={STATUS_TONE[b.status]} className="text-sm">{STATUS_LABEL[b.status]}</Badge>
            <span className="font-medium">{dateTime(b.startsAt, tz)} – {timeOf(b.endsAt, tz)}</span>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <a href={`mailto:${b.customer.email}`} className="flex items-center gap-1.5"><Mail className="size-4" />{b.customer.email}</a>
            {b.customer.phone && <a href={`tel:${b.customer.phone}`} className="flex items-center gap-1.5"><Phone className="size-4" />{b.customer.phone}</a>}
          </div>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {b.items.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="w-16 font-medium">{timeOf(i.startsAt, tz)}</span>
                <span className="flex-1">{i.serviceName}<span className="block text-xs text-muted">{i.staffName}{i.staffRequested && ' (requested)'} · {duration(i.durationMinutes)}</span></span>
                <span>{money(i.price, b.currency)}</span>
              </li>
            ))}
          </ul>
          {b.customerNote && <p className="rounded-xl bg-sand p-3 text-sm"><b>Client note:</b> {b.customerNote}</p>}
          {b.cancellationReason && <p className="rounded-xl bg-sand p-3 text-sm"><b>Cancelled by {b.cancelledBy}:</b> {b.cancellationReason}</p>}

          {actionError && <ErrorNote message={actionError} />}

          {b.status === 'confirmed' && mode === 'view' && (
            <div className="flex flex-wrap gap-2 border-t border-line pt-5">
              <Button onClick={() => act('complete', 'Marked as completed — the client can now leave a review')} loading={busy === 'complete'}><CircleCheck className="size-4" />Complete</Button>
              <Button variant="secondary" onClick={() => setMode('reschedule')}><CalendarClock className="size-4" />Reschedule</Button>
              <Button variant="secondary" disabled={!started} title={started ? '' : 'Available after the start time'} onClick={() => act('no-show', 'Recorded as no-show')} loading={busy === 'no-show'}><UserX className="size-4" />No-show</Button>
              <Button variant="danger" className="ml-auto" onClick={() => setMode('cancel')}><Ban className="size-4" />Cancel</Button>
            </div>
          )}

          {mode === 'cancel' && (
            <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50/50 p-4">
              <p className="font-medium">Emergency cancellation</p>
              <p className="text-sm text-muted">The client is emailed immediately with this reason. Waitlisted clients for that day are notified that a slot opened.</p>
              <div className="flex flex-wrap gap-2">{QUICK_REASONS.map((r) => <button key={r} onClick={() => setReason(r)} className="rounded-full border border-line bg-white px-3 py-1 text-xs hover:border-ink/40">{r}</button>)}</div>
              <Field label="Reason shown to the client">{(id) => <Textarea id={id} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />}</Field>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setMode('view')}>Back</Button>
                <Button variant="danger" disabled={reason.trim().length < 3} loading={busy === 'cancel'} onClick={() => act('cancel', 'Appointment cancelled and client notified')}>Cancel &amp; notify client</Button>
              </div>
            </div>
          )}
        </div>
      )}
      {b && mode === 'reschedule' && (
        <RescheduleDialog booking={b} timezone={tz} endpoint={`/manage/salons/${salonId}/bookings/${b.id}/reschedule`} open onClose={() => setMode('view')} onDone={() => { reload(); onChanged(); }} />
      )}
    </Modal>
  );
}
