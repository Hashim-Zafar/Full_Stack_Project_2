'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Heart } from 'lucide-react';
import { errorMessage } from '../../../shared/frontend/api';
import { useApiClient } from '../../../shared/frontend/use-api';
import { cx, useToast } from '../../../shared/frontend/ui';
import { useSession } from '../auth/session';

/** Optimistic favourite toggle: the heart flips immediately and rolls back if the API call fails. */
export function FavoriteButton({ salonId, initial, onChange, compact }: { salonId: string; initial: boolean; onChange?: (v: boolean) => void; compact?: boolean }) {
  const [saved, setSaved] = useState(initial);
  const { status } = useSession();
  const call = useApiClient();
  const toast = useToast();
  const router = useRouter();

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (status !== 'authenticated') return router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    const next = !saved;
    setSaved(next);
    try {
      await call(`/me/favorites/${salonId}`, { method: next ? 'PUT' : 'DELETE' });
      onChange?.(next);
      toast(next ? 'Saved to favourites' : 'Removed from favourites');
    } catch (err) {
      setSaved(!next);
      toast(errorMessage(err), 'error');
    }
  }

  return (
    <button onClick={toggle} aria-pressed={saved} aria-label={saved ? 'Remove from favourites' : 'Save to favourites'}
      className={cx('inline-flex items-center gap-2 rounded-full bg-white/95 font-medium shadow-sm transition hover:scale-105', compact ? 'p-2' : 'border border-line px-4 py-2 text-sm')}>
      <Heart className={cx('size-4 transition', saved ? 'fill-rose-500 text-rose-500' : 'text-ink')} />
      {!compact && (saved ? 'Saved' : 'Save')}
    </button>
  );
}
