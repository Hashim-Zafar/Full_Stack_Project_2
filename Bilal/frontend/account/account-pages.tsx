'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CalendarDays, Heart, LayoutDashboard, Store } from 'lucide-react';
import { errorMessage } from '../../../shared/frontend/api';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { SalonCard as SalonCardData } from '../../../shared/frontend/types';
import { Avatar, Badge, Button, Card, EmptyState, ErrorNote, Field, Input, LinkButton, PageHeader, Skeleton, useToast } from '../../../shared/frontend/ui';
import { RequireAuth } from '../auth/require-auth';
import { useSession } from '../auth/session';
import { SalonCard } from '../marketplace/salon-card';

export function AccountPage() {
  return (
    <RequireAuth>
      <AccountContent />
    </RequireAuth>
  );
}

function AccountContent() {
  const { user, memberships, refresh } = useSession();
  const call = useApiClient();
  const toast = useToast();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setFullName(user?.fullName ?? '');
    setPhone(user?.phone ?? '');
  }, [user]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await call('/auth/me', { method: 'PATCH', body: { fullName, phone: phone.trim() || null } });
      await refresh();
      toast('Profile updated');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <PageHeader title="Your account" subtitle={user?.email} />
      <div className="grid gap-6 md:grid-cols-[1fr_280px]">
        <Card className="p-6">
          <div className="mb-6 flex items-center gap-4">
            <Avatar name={user?.fullName ?? '?'} size={56} color="#17131c" />
            <div><p className="font-semibold">{user?.fullName}</p><p className="text-sm text-muted">Signed in with {user?.email.endsWith('demo.velora.pk') ? 'a demo account' : 'Google'}</p></div>
          </div>
          <form onSubmit={save} className="space-y-4">
            <Field label="Full name">{(id) => <Input id={id} value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} />}</Field>
            <Field label="Phone" hint="Salons may call you about your appointments.">{(id) => <Input id={id} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+92 300 1234567" />}</Field>
            {error && <ErrorNote message={error} />}
            <Button type="submit" loading={saving}>Save changes</Button>
          </form>
        </Card>
        <div className="space-y-3">
          <QuickLink href="/account/bookings" icon={<CalendarDays className="size-5" />} title="My bookings" />
          <QuickLink href="/account/favorites" icon={<Heart className="size-5" />} title="Favourites" />
          {memberships.map((m) => (
            <QuickLink key={m.salonId} href={`/dashboard/${m.salonId}`} icon={<LayoutDashboard className="size-5" />} title={m.salonName} badge={m.role} />
          ))}
          {!memberships.length && <QuickLink href="/business/register" icon={<Store className="size-5" />} title="List your business" />}
        </div>
      </div>
    </div>
  );
}

function QuickLink({ href, icon, title, badge }: { href: string; icon: React.ReactNode; title: string; badge?: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 transition hover:border-ink/30">
      <span className="text-brand">{icon}</span>
      <span className="flex-1 font-medium">{title}</span>
      {badge && <Badge tone="brand">{badge}</Badge>}
    </Link>
  );
}

export function FavoritesPage() {
  return (
    <RequireAuth message="Sign in to see the salons you've saved.">
      <FavoritesContent />
    </RequireAuth>
  );
}

function FavoritesContent() {
  const { data, error, loading, setData } = useApi<SalonCardData[]>('/me/favorites', { auth: true });
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <PageHeader title="Favourites" subtitle="Salons you've saved for later." />
      {error && <ErrorNote message={error} />}
      {loading && <div className="grid gap-5 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div>}
      {data && !data.length && (
        <EmptyState icon={<Heart className="size-5" />} title="No favourites yet" action={<LinkButton href="/search">Explore salons</LinkButton>}>
          Tap the heart on any salon to save it here.
        </EmptyState>
      )}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((s) => (
          <SalonCard key={s.id} salon={{ ...s, isFavorite: true }} onFavoriteChange={(saved) => !saved && setData((list) => list?.filter((x) => x.id !== s.id) ?? null)} />
        ))}
      </div>
    </div>
  );
}
