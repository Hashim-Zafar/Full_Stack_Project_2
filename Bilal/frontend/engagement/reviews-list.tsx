'use client';
import { useEffect, useState } from 'react';
import { MessageSquareReply } from 'lucide-react';
import { apiRequest } from '../../../shared/frontend/api';
import { dayLabel } from '../../../shared/frontend/format';
import type { PublicReview } from '../../../shared/frontend/types';
import { Button, Stars } from '../../../shared/frontend/ui';

/** Paginated public reviews ("Load more"). */
export function ReviewsList({ slug }: { slug: string }) {
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [page, setPage] = useState(1);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<PublicReview[]>(`/marketplace/salons/${slug}/reviews?page=${page}`)
      .then((rows) => {
        setReviews((prev) => (page === 1 ? rows : [...prev, ...rows]));
        setDone(rows.length < 10);
      })
      .finally(() => setLoading(false));
  }, [slug, page]);

  if (!loading && !reviews.length) return <p className="text-sm text-muted">No reviews yet — be the first after your visit.</p>;

  return (
    <div className="space-y-5">
      {reviews.map((r) => (
        <article key={r.id} className="border-b border-line pb-5 last:border-0">
          <div className="flex items-center justify-between">
            <p className="font-medium">{r.author}</p>
            <span className="text-xs text-muted">{dayLabel(r.createdAt)}</span>
          </div>
          <Stars value={r.rating} className="mt-1" />
          {r.comment && <p className="mt-2 text-sm leading-relaxed">{r.comment}</p>}
          {r.reply && (
            <div className="mt-3 rounded-xl bg-sand p-3 text-sm">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold"><MessageSquareReply className="size-3.5" />Response from the salon</p>
              {r.reply}
            </div>
          )}
        </article>
      ))}
      {!done && <Button variant="secondary" loading={loading} onClick={() => setPage((p) => p + 1)}>Load more reviews</Button>}
    </div>
  );
}
