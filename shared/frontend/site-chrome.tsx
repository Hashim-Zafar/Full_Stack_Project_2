'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, Heart, LayoutDashboard, LogOut, Search, UserRound } from 'lucide-react';
import { useSession } from '../../Bilal/frontend/auth/session';
import { Avatar, LinkButton, cx } from './ui';

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cx('flex items-center gap-2', className)} aria-label="Velora home">
      <span className="grid size-8 place-items-center rounded-full bg-ink text-white">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5l8 15 8-15" /></svg>
      </span>
      <span className="font-display text-2xl font-semibold tracking-tight">velora</span>
    </Link>
  );
}

export function SiteHeader() {
  const path = usePathname();
  const { status, user, memberships, signOut, demoMode } = useSession();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => menu.current && !menu.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (path.startsWith('/dashboard')) return null; // the dashboard has its own chrome

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
      {demoMode && (
        <div className="bg-ink py-1.5 text-center text-xs text-white/80">
          Demo mode · fictional salons and data · emails are logged, not sent
        </div>
      )}
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <Link href="/search" className="ml-4 hidden items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm text-muted shadow-sm transition hover:border-ink/30 md:flex md:w-72">
          <Search className="size-4" /> Search salons and treatments
        </Link>
        <nav className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link href="/business" className="hidden rounded-full px-3 py-2 text-sm font-medium hover:bg-sand sm:block">For business</Link>
          {status === 'authenticated' && user ? (
            <div className="relative" ref={menu}>
              <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 hover:border-ink/30" aria-expanded={open}>
                <Avatar name={user.fullName} size={30} color="#17131c" />
                <span className="hidden text-sm font-medium sm:block">{user.fullName.split(' ')[0]}</span>
                <ChevronDown className="size-4 text-muted" />
              </button>
              {open && (
                <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-white py-2 shadow-[var(--shadow-lift)] animate-slide-up">
                  <div className="px-4 pb-2 pt-1">
                    <p className="font-medium">{user.fullName}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                  </div>
                  <MenuLink href="/account/bookings" icon={<CalendarDays className="size-4" />}>My bookings</MenuLink>
                  <MenuLink href="/account/favorites" icon={<Heart className="size-4" />}>Favourites</MenuLink>
                  <MenuLink href="/account" icon={<UserRound className="size-4" />}>Profile</MenuLink>
                  {memberships.length > 0 && (
                    <MenuLink href={`/dashboard/${memberships[0].salonId}`} icon={<LayoutDashboard className="size-4" />}>Salon dashboard</MenuLink>
                  )}
                  <button onClick={() => void signOut()} className="flex w-full items-center gap-3 border-t border-line px-4 py-2.5 text-left text-sm hover:bg-sand">
                    <LogOut className="size-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : status === 'anonymous' ? (
            <LinkButton href={`/login?next=${encodeURIComponent(path)}`} size="sm">Sign in</LinkButton>
          ) : null}
        </nav>
      </div>
    </header>
  );
}

function MenuLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return <Link href={href} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-sand">{icon}{children}</Link>;
}

export function SiteFooter() {
  const path = usePathname();
  if (path.startsWith('/dashboard')) return null;
  return (
    <footer className="mt-24 border-t border-line bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-muted">Discover and book trusted salons, spas and barbers across Pakistan — and run your beauty business in one place.</p>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold">For customers</p>
          <ul className="space-y-2 text-muted">
            <li><Link href="/search" className="hover:text-ink">Find a salon</Link></li>
            <li><Link href="/account/bookings" className="hover:text-ink">My bookings</Link></li>
            <li><Link href="/account/favorites" className="hover:text-ink">Favourites</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold">For business</p>
          <ul className="space-y-2 text-muted">
            <li><Link href="/business" className="hover:text-ink">Why Velora</Link></li>
            <li><Link href="/business/register" className="hover:text-ink">List your salon</Link></li>
            <li><Link href="/dashboard" className="hover:text-ink">Dashboard</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-muted">© {new Date().getFullYear()} Velora · Full Stack Web Development lab project · Air University</div>
    </footer>
  );
}
