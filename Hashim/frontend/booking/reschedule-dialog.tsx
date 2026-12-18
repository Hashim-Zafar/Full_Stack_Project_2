'use client';
import { useState } from 'react';
import { errorMessage } from '../../../shared/frontend/api';
import { dateTime } from '../../../shared/frontend/format';
import { useApiClient } from '../../../shared/frontend/use-api';
import type { Booking, Slot } from '../../../shared/frontend/types';
import { Button, ErrorNote, Modal, useToast } from '../../../shared/frontend/ui';
import { TimePicker } from './time-picker';

/**
 * Pick a new time for an existing booking. The same services are kept, and a
 * professional the client explicitly chose stays assigned.
 * `endpoint` is the customer route (/bookings/:id/reschedule) or the salon route.
 */
export function RescheduleDialog({ booking, timezone, endpoint, open, onClose, onDone }: {
  booking: Booking; timezone: string; endpoint: string; open: boolean; onClose: () => void; onDone: () => void;
}) {
  const call = useApiClient();
  const toast = useToast();
  const [slot, setSlot] = useState<Slot | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const cart = booking.items.map((i) => ({ serviceId: i.serviceId, staffId: i.staffRequested ? i.staffId : null }));

  async function save() {
    if (!slot) return;
    setSaving(true);
    setError('');
    try {
      await call(endpoint, { method: 'POST', body: { startsAt: slot.startsAt } });
      toast(`Moved to ${dateTime(slot.startsAt, timezone)}. Everyone has been emailed.`);
      onDone();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Reschedule ${booking.reference}`} wide
      footer={<><Button variant="ghost" onClick={onClose}>Keep current time</Button><Button onClick={save} disabled={!slot} loading={saving}>Move appointment</Button></>}>
      <p className="mb-4 text-sm text-muted">Currently {dateTime(booking.startsAt, timezone)}.</p>
      {open && <TimePicker salonId={booking.salonId} timezone={timezone} cart={cart} selected={slot} onSelect={(s) => setSlot(s)} />}
      {error && <div className="mt-4"><ErrorNote message={error} /></div>}
    </Modal>
  );
}
