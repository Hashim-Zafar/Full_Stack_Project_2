'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, CalendarCheck, MapPin, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useApi } from '../../../shared/frontend/use-api';
import type { Category, SearchResult } from '../../../shared/frontend/types';
import { Button, LinkButton, Skeleton } from '../../../shared/frontend/ui';
import { CATEGORY_ICONS, SalonCard } from './salon-card';

export function HomePage() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const categories = useApi<Category[]>('/marketplace/categories');
  const cities = useApi<{ city: string; salonCount: number }[]>('/marketplace/cities');
  const featured = useApi<SearchResult>('/marketplace/salons?sort=recommended&pageSize=6');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (city) params.set('city', city);
    router.push(`/search?${params}`);
  }

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,#ede4fe,transparent)]" />
        <div className="relative mx-auto max-w-5xl px-4 pb-16 pt-16 text-center sm:px-6 sm:pt-24">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-muted">
            <Sparkles className="size-3.5 text-brand" /> Instant online booking · Free for customers
          </p>
          <h1 className="text-5xl font-semibold leading-[1.05] sm:text-7xl">
            Book your next <em className="font-normal text-brand">glow-up</em>
            <br className="hidden sm:block" /> in seconds.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">Hair, nails, barbers, spas and skin clinics across Pakistan — see real availability and book with the professional you trust.</p>

          <form onSubmit={submit} className="mx-auto mt-10 flex max-w-3xl flex-col gap-2 rounded-3xl border border-line bg-white p-2 shadow-[var(--shadow-lift)] sm:flex-row sm:rounded-full">
            <label className="flex flex-1 items-center gap-3 rounded-full px-4 py-2">
              <Search className="size-5 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Treatment or salon (e.g. keratin, fade)" className="w-full bg-transparent py-1 text-base outline-none" />
            </label>
            <label className="flex items-center gap-3 rounded-full border-line px-4 py-2 sm:border-l">
              <MapPin className="size-5 text-muted" />
              <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full bg-transparent py-1 text-base outline-none sm:w-40">
                <option value="">All cities</option>
                {cities.data?.map((c) => <option key={c.city} value={c.city}>{c.city}</option>)}
              </select>
            </label>
            <Button type="submit" size="lg">Search</Button>
          </form>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
          {categories.loading && Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-28" />)}
          {categories.data?.map((c) => {
            const Icon = CATEGORY_ICONS[c.icon] ?? Sparkles;
            return (
              <Link key={c.id} href={`/search?category=${c.slug}`} className="group flex flex-col items-center gap-2 rounded-2xl border border-line bg-white p-4 text-center transition hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-[var(--shadow-soft)]">
                <span className="grid size-11 place-items-center rounded-full bg-brand-soft text-brand transition group-hover:bg-brand group-hover:text-white"><Icon className="size-5" /></span>
                <span className="text-sm font-medium leading-tight">{c.name}</span>
                <span className="text-xs text-muted">{c.salonCount} salon{c.salonCount === 1 ? '' : 's'}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured */}
      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-3xl font-semibold">Top-rated near you</h2>
            <p className="text-muted">Ranked by verified reviews from completed visits.</p>
          </div>
          <Link href="/search" className="hidden items-center gap-1 text-sm font-medium hover:underline sm:flex">See all <ArrowRight className="size-4" /></Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.loading && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-72" />)}
          {featured.data?.items.map((s) => <SalonCard key={s.id} salon={s} />)}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <div className="grid gap-6 rounded-[2rem] bg-ink p-8 text-white sm:p-12 md:grid-cols-3">
          {[
            [Search, 'Discover', 'Compare salons by rating, price and treatments, with the full menu and prices up front.'],
            [CalendarCheck, 'Book instantly', 'Pick services, your favourite professional and a live time slot. Confirmation lands in your inbox.'],
            [ShieldCheck, 'Trust the reviews', 'Only customers whose visit was completed can review, so every star is earned.'],
          ].map(([Icon, title, text]) => {
            const I = Icon as typeof Search;
            return (
              <div key={title as string}>
                <I className="mb-4 size-7 text-violet-300" />
                <h3 className="text-xl font-semibold">{title as string}</h3>
                <p className="mt-2 text-white/70">{text as string}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Business CTA */}
      <section className="mx-auto mt-24 max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[2rem] border border-line bg-white p-8 sm:p-12 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Velora for business</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Run your salon, not your phone.</h2>
            <p className="mt-2 max-w-xl text-muted">Online bookings 24/7, a smart calendar, team schedules, client records and analytics — free to get started.</p>
          </div>
          <LinkButton href="/business" size="lg">List your business <ArrowRight className="size-4" /></LinkButton>
        </div>
      </section>
    </>
  );
}
