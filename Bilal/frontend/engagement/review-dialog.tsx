'use client';
import { useState } from 'react';
import { errorMessage } from '../../../shared/frontend/api';
import { useApiClient } from '../../../shared/frontend/use-api';
import { Button, ErrorNote, Modal, StarInput, Textarea, useToast } from '../../../shared/frontend/ui';

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'];

/** Verified review for a completed booking (used from the customer's booking history). */
export function ReviewDialog({ bookingId, salonName, open, onClose, onSaved }: { bookingId: string; salonName: string; open: boolean; onClose: () => void; onSaved: () => void }) {
  const call = useApiClient();
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setSaving(true);
    setError('');
    try {
      await call(`/bookings/${bookingId}/review`, { method: 'POST', body: { rating, comment } });
      toast('Thanks for your review!');
      onSaved();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Review ${salonName}`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={!rating} loading={saving}>Post review</Button></>}>
      <div className="flex flex-col items-center gap-2 py-2">
        <StarInput value={rating} onChange={setRating} />
        <p className="h-5 text-sm font-medium text-muted">{LABELS[rating]}</p>
      </div>
      <Textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} placeholder="What did you love? Anything they could improve?" className="mt-3" />
      <p className="mt-2 text-xs text-muted">Your review shows your first name and last initial. It is marked as verified because you completed this visit.</p>
      {error && <div className="mt-3"><ErrorNote message={error} /></div>}
    </Modal>
  );
}
