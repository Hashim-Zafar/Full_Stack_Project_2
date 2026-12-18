'use client';
import { useState } from 'react';
import { MessageSquareReply, Star } from 'lucide-react';
import { useDashboard } from '../../../Shahab/frontend/dashboard/dashboard-shell';
import { errorMessage } from '../../../shared/frontend/api';
import { dayLabel } from '../../../shared/frontend/format';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { SalonReview } from '../../../shared/frontend/types';
import { Badge, Button, Card, EmptyState, ErrorNote, PageHeader, Segmented, Spinner, Stars, Textarea, useToast } from '../../../shared/frontend/ui';

/** Verified reviews for the salon, with public replies. */
export function SalonReviewsPage() {
  const { salonId, salon, can } = useDashboard();
  const { data, error, loading, reload } = useApi<SalonReview[]>(`/manage/salons/${salonId}/reviews`, { auth: true });
  const [filter, setFilter] = useState<'all' | 'unanswered'>('all');
  const shown = data?.filter((r) => filter === 'all' || !r.reply);

  return (
    <>
      <PageHeader eyebrow="Reputation" title="Reviews"
        subtitle={salon.ratingCount ? `${salon.ratingAverage.toFixed(2)} average from ${salon.ratingCount} verified reviews` : 'No reviews yet'}
        actions={<Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'unanswered', label: 'Needs reply' }]} />} />
      {error && <ErrorNote message={error} />}
      {loading && !data && <Spinner />}
      {shown?.length === 0 && <EmptyState icon={<Star className="size-5" />} title={filter === 'all' ? 'No reviews yet' : 'All caught up'}>Clients can review after a visit is marked completed.</EmptyState>}
      <div className="space-y-4">
        {shown?.map((r) => <ReviewItem key={r.id} review={r} canReply={can('manager')} onReplied={reload} />)}
      </div>
    </>
  );
}

function ReviewItem({ review: r, canReply, onReplied }: { review: SalonReview; canReply: boolean; onReplied: () => void }) {
  const { salonId } = useDashboard();
  const call = useApiClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [reply, setReply] = useState(r.reply ?? '');
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await call(`/manage/salons/${salonId}/reviews/${r.id}/reply`, { method: 'POST', body: { reply } });
      toast('Reply published');
      setEditing(false);
      onReplied();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-3">
        <Stars value={r.rating} />
        <span className="font-medium">{r.customerName}</span>
        <Badge tone="success">Verified · {r.reference}</Badge>
        <span className="ml-auto text-xs text-muted">{dayLabel(r.createdAt)}</span>
      </div>
      {r.comment && <p className="mt-3 text-sm leading-relaxed">{r.comment}</p>}
      {r.reply && !editing && (
        <div className="mt-3 rounded-xl bg-sand p-3 text-sm">
          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold"><MessageSquareReply className="size-3.5" />Your reply</p>{r.reply}
        </div>
      )}
      {canReply && !editing && <Button variant="ghost" size="sm" className="mt-3" onClick={() => setEditing(true)}>{r.reply ? 'Edit reply' : 'Reply publicly'}</Button>}
      {editing && (
        <div className="mt-3 space-y-2">
          <Textarea value={reply} onChange={(e) => setReply(e.target.value)} maxLength={2000} placeholder="Thank the client or address their feedback — replies are public." autoFocus />
          <div className="flex gap-2"><Button size="sm" onClick={save} loading={saving} disabled={reply.trim().length < 2}>Publish reply</Button><Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
        </div>
      )}
    </Card>
  );
}
