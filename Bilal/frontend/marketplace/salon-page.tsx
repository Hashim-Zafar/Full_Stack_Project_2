'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Check, Clock, MapPin, Phone, Plus, ShieldCheck } from 'lucide-react';
import { WEEKDAYS, duration, minuteLabel, money } from '../../../shared/frontend/format';
import { useApi } from '../../../shared/frontend/use-api';
import type { MenuService, SalonPage as SalonPageData } from '../../../shared/frontend/types';
import { Avatar, ErrorNote, LinkButton, Spinner, Stars, cx } from '../../../shared/frontend/ui';
import { FavoriteButton } from '../engagement/favorite-button';
import { ReviewsList } from '../engagement/reviews-list';
import { SalonCover } from './salon-card';

/** Public salon profile: menu, team, reviews, hours. Customers build a cart here, then continue to booking. */
export function SalonPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, error, loading, reload } = useApi<SalonPageData>(`/marketplace/salons/${slug}`);
  const [cart, setCart] = useState<string[]>([]);
  const [tab, setTab] = useState<string | null>(null);

  const services = useMemo(() => new Map(data?.categories.flatMap((c) => c.services).map((s) => [s.id, s]) ?? []), [data]);
  if (loading && !data) return <Spinner />;
  if (error || !data) return <div className="mx-auto max-w-3xl p-6"><ErrorNote message={error || 'Salon not found.'} onRetry={reload} /></div>;

  const { salon } = data;
  const selected = cart.map((id) => services.get(id)!).filter(Boolean);
  const total = selected.reduce((sum, s) => sum + s.price, 0);
  const minutes = selected.reduce((sum, s) => sum + s.durationMinutes, 0);
  const activeTab = tab ?? data.categories[0]?.slug;
  const toggle = (id: string) => setCart((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 6 ? c : [...c, id]));
  const bookHref = `/salons/${salon.slug}/book?services=${cart.join(',')}`;

  return (
    <div className="pb-28">
      <SalonCover accent={salon.accentColor} image={salon.coverImageUrl} className="h-56 sm:h-72">
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
      </SalonCover>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="relative -mt-16 rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-[var(--shadow-lift)] sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-4xl font-semibold sm:text-5xl">{salon.name}</h1>
              <p className="mt-1 text-lg text-muted">{salon.tagline}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                {salon.ratingCount > 0 && (
                  <a href="#reviews" className="flex items-center gap-1.5 font-semibold">{salon.ratingAverage.toFixed(1)} <Stars value={salon.ratingAverage} /> <span className="font-normal text-muted underline">({salon.ratingCount})</span></a>
                )}
                <span className="flex items-center gap-1.5 text-muted"><MapPin className="size-4" />{salon.addressLine}, {salon.area}, {salon.city}</span>
                <OpenNow hours={data.hours} timezone={salon.timezone} />
              </div>
            </div>
            <FavoriteButton salonId={salon.id} initial={data.isFavorite} />
          </div>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
          <div>
            {/* Service menu */}
            <section>
              <h2 className="text-2xl font-semibold">Services</h2>
              <div className="sticky top-16 z-20 -mx-4 mt-4 flex gap-2 overflow-x-auto bg-canvas/95 px-4 py-3 backdrop-blur scrollbar-none sm:mx-0 sm:px-0">
                {data.categories.map((c) => (
                  <button key={c.slug} onClick={() => setTab(c.slug)}
                    className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-medium transition', activeTab === c.slug ? 'bg-ink text-white' : 'bg-white text-ink hover:bg-sand')}>
                    {c.name}
                  </button>
                ))}
              </div>
              <div className="mt-2 space-y-3">
                {data.categories.find((c) => c.slug === activeTab)?.services.map((s) => (
                  <ServiceRow key={s.id} service={s} currency={salon.currency} selected={cart.includes(s.id)} onToggle={() => toggle(s.id)}
                    team={data.team.filter((t) => s.staffIds.includes(t.id))} />
                ))}
              </div>
            </section>

            {/* Team */}
            <section className="mt-14">
              <h2 className="text-2xl font-semibold">Team</h2>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {data.team.map((t) => (
                  <div key={t.id} className="rounded-2xl border border-line bg-white p-4 text-center">
                    <Avatar name={t.name} color={t.color} size={64} />
                    <p className="mt-3 font-medium leading-tight">{t.name}</p>
                    <p className="text-xs text-muted">{t.title}</p>
                    <p className="mt-1 text-xs text-muted">{t.serviceIds.length} services</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Reviews */}
            <section id="reviews" className="mt-14 scroll-mt-24">
              <h2 className="text-2xl font-semibold">Reviews</h2>
              <div className="mt-4 grid gap-6 sm:grid-cols-[200px_1fr]">
                <div>
                  <p className="font-display text-5xl font-semibold">{salon.ratingCount ? salon.ratingAverage.toFixed(1) : '—'}</p>
                  <Stars value={salon.ratingAverage} size={16} />
                  <p className="mt-1 text-sm text-muted">{salon.ratingCount} verified reviews</p>
                  <div className="mt-4 space-y-1.5">
                    {data.ratingDistribution.map((d) => (
                      <div key={d.rating} className="flex items-center gap-2 text-xs">
                        <span className="w-3">{d.rating}</span>
                        <div className="h-1.5 flex-1 rounded-full bg-sand"><div className="h-full rounded-full bg-amber-400" style={{ width: `${salon.ratingCount ? (d.count / salon.ratingCount) * 100 : 0}%` }} /></div>
                        <span className="w-4 text-right text-muted">{d.count}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 flex items-start gap-1.5 text-xs text-muted"><ShieldCheck className="mt-0.5 size-3.5 shrink-0" />Only clients with a completed visit can leave a review.</p>
                </div>
                <ReviewsList slug={salon.slug} />
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-[var(--radius-card)] border border-line bg-white p-6">
              <h3 className="text-lg font-semibold">About</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{salon.description}</p>
              <a href={`tel:${salon.phone}`} className="mt-4 flex items-center gap-2 text-sm font-medium"><Phone className="size-4" />{salon.phone}</a>
            </div>
            <div className="rounded-[var(--radius-card)] border border-line bg-white p-6">
              <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold"><Clock className="size-4" />Opening hours</h3>
              <ul className="space-y-1.5 text-sm">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                  const h = data.hours.find((x) => x.weekday === d);
                  return (
                    <li key={d} className="flex justify-between">
                      <span>{WEEKDAYS[d]}</span>
                      <span className={h ? '' : 'text-muted'}>{h ? `${minuteLabel(h.opensAt)} – ${minuteLabel(h.closesAt)}` : 'Closed'}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 text-xs text-muted">Free cancellation up to {salon.cancellationNoticeHours} hour{salon.cancellationNoticeHours === 1 ? '' : 's'} before your appointment.</p>
            </div>
          </aside>
        </div>
      </div>

      {/* Cart bar */}
      {cart.length > 0 && (
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur animate-slide-up">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="text-sm">
            <p className="font-semibold">{cart.length} service{cart.length === 1 ? '' : 's'} · {money(total, salon.currency)}</p>
            <p className="text-muted">{duration(minutes)} {cart.length >= 6 && '· maximum reached'}</p>
          </div>
          <LinkButton href={bookHref} size="lg">Continue</LinkButton>
        </div>
      </div>
      )}
    </div>
  );
}

function ServiceRow({ service, currency, selected, onToggle, team }: { service: MenuService; currency: string; selected: boolean; onToggle: () => void; team: { id: string; name: string; color: string }[] }) {
  return (
    <div className={cx('flex items-center gap-4 rounded-2xl border bg-white p-4 transition', selected ? 'border-ink shadow-[var(--shadow-soft)]' : 'border-line')}>
      <div className="flex-1">
        <p className="font-medium">{service.name}</p>
        <p className="text-sm text-muted">{duration(service.durationMinutes)}{service.description && ` · ${service.description}`}</p>
        <div className="mt-2 flex items-center gap-2">
          <div className="flex -space-x-2">{team.slice(0, 4).map((t) => <span key={t.id} className="rounded-full ring-2 ring-white"><Avatar name={t.name} color={t.color} size={22} /></span>)}</div>
          <span className="text-xs text-muted">{team.length} professional{team.length === 1 ? '' : 's'}</span>
        </div>
      </div>
      <p className="font-semibold">{money(service.price, currency)}</p>
      <button onClick={onToggle} aria-pressed={selected} aria-label={selected ? `Remove ${service.name}` : `Add ${service.name}`}
        className={cx('grid size-10 shrink-0 place-items-center rounded-full border transition', selected ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink')}>
        {selected ? <Check className="size-4" /> : <Plus className="size-4" />}
      </button>
    </div>
  );
}

function OpenNow({ hours, timezone }: { hours: { weekday: number; opensAt: number; closesAt: number }[]; timezone: string }) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.find((p) => p.type === 'weekday')!.value);
  const minute = Number(parts.find((p) => p.type === 'hour')!.value) * 60 + Number(parts.find((p) => p.type === 'minute')!.value);
  const today = hours.find((h) => h.weekday === weekday);
  const open = today && minute >= today.opensAt && minute < today.closesAt;
  return (
    <span className={cx('font-medium', open ? 'text-success' : 'text-muted')}>
      {open ? `Open until ${minuteLabel(today!.closesAt)}` : 'Closed now'}
    </span>
  );
}

export function BackToSalon({ slug, name }: { slug: string; name: string }) {
  return <Link href={`/salons/${slug}`} className="text-sm text-muted hover:text-ink">← {name}</Link>;
}
