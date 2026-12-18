'use client';
import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { type ReactNode, createContext, useContext, useEffect, useState } from 'react';
import {
  BarChart3, Bell, CalendarDays, ExternalLink, ListChecks, LogOut, Menu, Palmtree, Scissors, Settings, ShieldCheck, Star, Store, Users, UserSquare2, X,
} from 'lucide-react';
import { RequireAuth } from '../../../Bilal/frontend/auth/require-auth';
import { useSession } from '../../../Bilal/frontend/auth/session';
import { Logo } from '../../../shared/frontend/site-chrome';
import { useApi } from '../../../shared/frontend/use-api';
import type { ManagedSalon, MemberRole } from '../../../shared/frontend/types';
import { Avatar, Badge, EmptyState, ErrorNote, LinkButton, Spinner, cx } from '../../../shared/frontend/ui';

type DashboardContextValue = { salonId: string; salon: ManagedSalon; role: MemberRole; staffId: string | null; reloadSalon: () => void; can: (min: MemberRole) => boolean };
const DashboardContext = createContext<DashboardContextValue | null>(null);
const RANK: Record<MemberRole, number> = { staff: 1, manager: 2, owner: 3 };

export function useDashboard() {
  const value = useContext(DashboardContext);
  if (!value) throw new Error('useDashboard must be used inside the dashboard layout');
  return value;
}

const NAV: { href: string; label: string; icon: typeof BarChart3; min: MemberRole; owner: 'Shahab' | 'Hashim' | 'Bilal' }[] = [
  { href: '', label: 'Overview', icon: BarChart3, min: 'staff', owner: 'Shahab' },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays, min: 'staff', owner: 'Hashim' },
  { href: '/appointments', label: 'Appointments', icon: ListChecks, min: 'staff', owner: 'Hashim' },
  { href: '/clients', label: 'Clients', icon: UserSquare2, min: 'staff', owner: 'Shahab' },
  { href: '/services', label: 'Services', icon: Scissors, min: 'staff', owner: 'Shahab' },
  { href: '/team', label: 'Team & hours', icon: Users, min: 'staff', owner: 'Shahab' },
  { href: '/time-off', label: 'Time off', icon: Palmtree, min: 'staff', owner: 'Shahab' },
  { href: '/reviews', label: 'Reviews', icon: Star, min: 'staff', owner: 'Bilal' },
  { href: '/notifications', label: 'Notifications', icon: Bell, min: 'manager', owner: 'Hashim' },
  { href: '/access', label: 'Team access', icon: ShieldCheck, min: 'manager', owner: 'Bilal' },
  { href: '/settings', label: 'Settings', icon: Settings, min: 'manager', owner: 'Shahab' },
];

export function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth message="Sign in with the account that manages this salon.">
      <Shell>{children}</Shell>
    </RequireAuth>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { salonId } = useParams<{ salonId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const { memberships, user, signOut } = useSession();
  const membership = memberships.find((m) => m.salonId === salonId);
  const salon = useApi<ManagedSalon>(membership ? `/manage/salons/${salonId}` : null, { auth: true });
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (!membership) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20">
        <EmptyState icon={<Store className="size-5" />} title="No access to this salon" action={<LinkButton href="/dashboard">Go to my salons</LinkButton>}>
          Your account is not a member of this salon. Ask the owner to add you under Team access.
        </EmptyState>
      </div>
    );
  }
  if (salon.error) return <div className="p-8"><ErrorNote message={salon.error} onRetry={salon.reload} /></div>;
  if (!salon.data) return <Spinner label="Loading your salon…" />;

  const can = (min: MemberRole) => RANK[membership.role] >= RANK[min];
  const base = `/dashboard/${salonId}`;
  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-4">
      {NAV.filter((n) => can(n.min)).map(({ href, label, icon: Icon }) => {
        const active = href ? pathname.startsWith(base + href) : pathname === base;
        return (
          <Link key={label} href={base + href} className={cx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition', active ? 'bg-white font-medium text-ink shadow-[var(--shadow-soft)]' : 'text-white/70 hover:bg-white/10 hover:text-white')}>
            <Icon className="size-4" />{label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <DashboardContext.Provider value={{ salonId, salon: salon.data, role: membership.role, staffId: membership.staffId, reloadSalon: salon.reload, can }}>
      <div className="flex min-h-screen bg-canvas">
        <aside className={cx('fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-ink text-white transition-transform lg:translate-x-0', mobileOpen ? 'translate-x-0' : '-translate-x-full')}>
          <div className="flex items-center justify-between px-5 pb-2 pt-5 [&_span]:text-white">
            <Logo className="[&>span:first-child]:bg-white [&>span:first-child]:text-ink" />
            <button className="lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X className="size-5" /></button>
          </div>
          <div className="mx-3 mt-3 rounded-2xl bg-white/10 p-3">
            <select value={salonId} onChange={(e) => router.push(`/dashboard/${e.target.value}`)} className="w-full bg-transparent text-sm font-semibold outline-none [&>option]:text-ink" aria-label="Switch salon">
              {memberships.map((m) => <option key={m.salonId} value={m.salonId}>{m.salonName}</option>)}
            </select>
            <div className="mt-1 flex items-center gap-2 text-xs text-white/60">
              <Badge tone={salon.data.status === 'published' ? 'success' : 'warning'} className="!py-0">{salon.data.status === 'published' ? 'Live' : 'Draft'}</Badge>
              <span className="capitalize">{membership.role}</span>
            </div>
          </div>
          {nav}
          <div className="border-t border-white/10 p-3">
            {salon.data.status === 'published' && (
              <Link href={`/salons/${salon.data.slug}`} target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-white/70 hover:bg-white/10"><ExternalLink className="size-4" />View public page</Link>
            )}
            <Link href="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-white/70 hover:bg-white/10"><Store className="size-4" />Marketplace</Link>
            <div className="mt-2 flex items-center gap-3 px-3 py-2">
              <Avatar name={user?.fullName ?? '?'} size={30} color="#6d28d9" />
              <span className="flex-1 truncate text-sm">{user?.fullName}</span>
              <button onClick={() => void signOut().then(() => router.push('/'))} aria-label="Sign out" className="text-white/60 hover:text-white"><LogOut className="size-4" /></button>
            </div>
          </div>
        </aside>
        {mobileOpen && <div className="fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={() => setMobileOpen(false)} />}

        <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur lg:hidden">
            <button onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu className="size-5" /></button>
            <span className="font-semibold">{salon.data.name}</span>
          </header>
          <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-8">{children}</div>
        </div>
      </div>
    </DashboardContext.Provider>
  );
}

/** Guards a page section by role; shows an explanation instead of the page. */
export function RoleGate({ min, children }: { min: MemberRole; children: ReactNode }) {
  const { can } = useDashboard();
  if (can(min)) return <>{children}</>;
  return <EmptyState icon={<ShieldCheck className="size-5" />} title="Not available for your role">This page needs the {min} role. Ask the salon owner if you need access.</EmptyState>;
}

/** /dashboard — sends the user to their first salon or offers registration. */
export function DashboardIndex() {
  return (
    <RequireAuth>
      <DashboardRedirect />
    </RequireAuth>
  );
}

function DashboardRedirect() {
  const { memberships } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (memberships.length) router.replace(`/dashboard/${memberships[0].salonId}`);
  }, [memberships, router]);
  if (memberships.length) return <Spinner />;
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <EmptyState icon={<Store className="size-5" />} title="You don't manage a salon yet" action={<LinkButton href="/business/register">Register your salon</LinkButton>}>
        Register your business to get a dashboard with online bookings, calendar, team schedules and analytics.
      </EmptyState>
    </div>
  );
}
