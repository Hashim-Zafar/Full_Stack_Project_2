'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SearchX, SlidersHorizontal } from 'lucide-react';
import { useApi } from '../../../shared/frontend/use-api';
import type { Category, SearchResult } from '../../../shared/frontend/types';
import { Button, EmptyState, ErrorNote, Input, Select, Skeleton, cx } from '../../../shared/frontend/ui';
import { SalonCard } from './salon-card';

const SORTS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'price', label: 'Lowest price' },
  { value: 'newest', label: 'Newest' },
];

/** Search and filters. All filter state lives in the URL so results are shareable and survive refresh. */
export function SearchPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const categories = useApi<Category[]>('/marketplace/categories');
  const cities = useApi<{ city: string; salonCount: number }[]>('/marketplace/cities');
  const results = useApi<SearchResult>(`/marketplace/salons?${new URLSearchParams({ pageSize: '12', ...Object.fromEntries(params) })}`);

  useEffect(() => {
    setText(params.get('q') ?? '');
  }, [params]);

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key);
    if (!('page' in changes)) next.delete('page');
    router.push(`${pathname}?${next}`, { scroll: false });
  }

  const active = params.get('category');
  const page = Number(params.get('page') ?? 1);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <form onSubmit={(e) => { e.preventDefault(); update({ q: text.trim() || null }); }} className="flex flex-col gap-3 sm:flex-row">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search treatments or salons…" className="h-12 rounded-full px-5 text-base" />
        <Button size="lg" type="submit">Search</Button>
      </form>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-2 scrollbar-none">
        <Chip active={!active} onClick={() => update({ category: null })}>All</Chip>
        {categories.data?.map((c) => <Chip key={c.slug} active={active === c.slug} onClick={() => update({ category: c.slug })}>{c.name}</Chip>)}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-b border-line pb-5">
        <SlidersHorizontal className="size-4 text-muted" />
        <Select value={params.get('city') ?? ''} onChange={(e) => update({ city: e.target.value || null })} className="w-auto rounded-full">
          <option value="">All cities</option>
          {cities.data?.map((c) => <option key={c.city} value={c.city}>{c.city} ({c.salonCount})</option>)}
        </Select>
        <Select value={params.get('minRating') ?? ''} onChange={(e) => update({ minRating: e.target.value || null })} className="w-auto rounded-full">
          <option value="">Any rating</option>
          <option value="4.5">4.5+ stars</option>
          <option value="4">4+ stars</option>
        </Select>
        <Select value={params.get('sort') ?? 'recommended'} onChange={(e) => update({ sort: e.target.value })} className="w-auto rounded-full">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
        {results.data && <span className="ml-auto text-sm text-muted">{results.data.total} salon{results.data.total === 1 ? '' : 's'}</span>}
      </div>

      <div className="mt-8">
        {results.error && <ErrorNote message={results.error} onRetry={results.reload} />}
        {results.loading && !results.data && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-72" />)}</div>
        )}
        {results.data && results.data.items.length === 0 && (
          <EmptyState icon={<SearchX className="size-5" />} title="No salons match those filters" action={<Button variant="secondary" onClick={() => router.push(pathname)}>Clear filters</Button>}>
            Try a different treatment, city or rating.
          </EmptyState>
        )}
        <div className={cx('grid gap-5 sm:grid-cols-2 lg:grid-cols-3 transition', results.loading && 'opacity-60')}>
          {results.data?.items.map((s) => <SalonCard key={s.id} salon={s} />)}
        </div>
        {results.data && results.data.pages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-3">
            <Button variant="secondary" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>Previous</Button>
            <span className="text-sm text-muted">Page {page} of {results.data.pages}</span>
            <Button variant="secondary" disabled={page >= results.data.pages} onClick={() => update({ page: String(page + 1) })}>Next</Button>
          </div>
        )}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cx('shrink-0 rounded-full border px-4 py-2 text-sm transition', active ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink/30')}>
      {children}
    </button>
  );
}
