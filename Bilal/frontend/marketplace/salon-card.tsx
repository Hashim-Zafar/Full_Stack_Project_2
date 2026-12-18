'use client';
import Link from 'next/link';
import { Brush, Droplets, Eye, Flower2, Hand, MapPin, Scissors, Sparkles, UserRound, Zap, type LucideIcon } from 'lucide-react';
import { money } from '../../../shared/frontend/format';
import type { SalonCard as SalonCardData } from '../../../shared/frontend/types';
import { Stars, cx } from '../../../shared/frontend/ui';
import { FavoriteButton } from '../engagement/favorite-button';

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  scissors: Scissors, hand: Hand, 'user-round': UserRound, sparkles: Sparkles, 'flower-2': Flower2, brush: Brush, eye: Eye, zap: Zap, droplets: Droplets,
};

/** Gradient cover generated from the salon's brand colour (or its photo, when uploaded). */
export function SalonCover({ accent, image, className, children }: { accent: string; image?: string | null; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cx('salon-cover relative overflow-hidden', className)} style={{ ['--accent' as string]: accent }}>
      {image && <img src={image} alt="" className="absolute inset-0 size-full object-cover" />}
      {children}
    </div>
  );
}

export function SalonCard({ salon, onFavoriteChange }: { salon: SalonCardData; onFavoriteChange?: (value: boolean) => void }) {
  return (
    <Link href={`/salons/${salon.slug}`} className="group block overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
      <SalonCover accent={salon.accentColor} image={salon.coverImageUrl} className="h-40">
        <span className="absolute bottom-3 left-4 z-10 font-display text-3xl font-semibold text-white/95 drop-shadow-sm">{salon.name.split(' ').map((w) => w[0]).join('').slice(0, 3)}</span>
        {salon.isFavorite !== undefined && (
          <div className="absolute right-3 top-3 z-10" onClick={(e) => e.preventDefault()}>
            <FavoriteButton salonId={salon.id} initial={salon.isFavorite} onChange={onFavoriteChange} compact />
          </div>
        )}
      </SalonCover>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-semibold leading-tight group-hover:underline">{salon.name}</h3>
          {salon.ratingCount > 0 ? (
            <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">{salon.ratingAverage.toFixed(1)}<Stars value={salon.ratingAverage} size={12} /></span>
          ) : (
            <span className="text-xs text-muted">New</span>
          )}
        </div>
        <p className="mt-1 flex items-center gap-1 text-sm text-muted"><MapPin className="size-3.5" />{[salon.area, salon.city].filter(Boolean).join(', ')}</p>
        {salon.categories && <p className="mt-2 line-clamp-1 text-xs text-muted">{salon.categories.join(' · ')}</p>}
        <p className="mt-3 text-sm">from <span className="font-semibold">{money(salon.minPrice, salon.currency)}</span>{salon.ratingCount > 0 && <span className="text-muted"> · {salon.ratingCount} reviews</span>}</p>
      </div>
    </Link>
  );
}
