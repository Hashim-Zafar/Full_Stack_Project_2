'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { Scissors, Store, UserRound } from 'lucide-react';
import { Logo } from '../../../shared/frontend/site-chrome';
import { Button, Card, ErrorNote, Spinner } from '../../../shared/frontend/ui';
import { type DemoPersona, useSession } from './session';

const PERSONAS: { persona: DemoPersona; title: string; description: string; icon: typeof UserRound }[] = [
  { persona: 'customer', title: 'Customer — Ayesha', description: 'Browse salons, book, cancel, reschedule and review.', icon: UserRound },
  { persona: 'owner', title: 'Salon owner — Sana', description: 'Owner of Glow Studio: full dashboard access.', icon: Store },
  { persona: 'staff', title: 'Stylist — Hira', description: 'Staff role at Glow Studio: calendar and own appointments.', icon: Scissors },
];

export function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next') || '/';
  const { status, error, demoMode, googleEnabled, signInDemo, signInWithGoogle, memberships } = useSession();

  // After Google redirects back here (or after a demo sign-in), continue to where the user was going.
  useEffect(() => {
    if (status !== 'authenticated') return;
    // Only same-site paths are allowed, so the `next` parameter cannot redirect to another website.
    const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/';
    router.replace(safeNext === '/' && memberships.length ? `/dashboard/${memberships[0].salonId}` : safeNext);
  }, [status, next, router, memberships]);

  if (status === 'authenticated') return <Spinner label="Signing you in…" />;

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo />
        <h1 className="mt-6 text-3xl font-semibold">Welcome to Velora</h1>
        <p className="mt-1 text-muted">Sign in to book appointments or manage your salon.</p>
      </div>
      <Card className="p-6">
        {error && <div className="mb-4"><ErrorNote message={error} /></div>}

        {googleEnabled && (
          <Button variant="secondary" size="lg" className="w-full" onClick={() => void signInWithGoogle(next)} loading={status === 'loading'}>
            <svg viewBox="0 0 48 48" className="size-5"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
            Continue with Google
          </Button>
        )}

        {demoMode && (
          <div className={googleEnabled ? 'mt-6 border-t border-line pt-6' : ''}>
            <p className="mb-3 text-sm font-medium">Try a demo account</p>
            <div className="space-y-2">
              {PERSONAS.map(({ persona, title, description, icon: Icon }) => (
                <button key={persona} onClick={() => void signInDemo(persona)} disabled={status === 'loading'}
                  className="flex w-full items-center gap-3 rounded-2xl border border-line p-3 text-left transition hover:border-ink/40 hover:bg-sand/50 disabled:opacity-50">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Icon className="size-5" /></span>
                  <span><span className="block text-sm font-medium">{title}</span><span className="block text-xs text-muted">{description}</span></span>
                </button>
              ))}
            </div>
          </div>
        )}

        {!googleEnabled && !demoMode && (
          <ErrorNote message="Sign-in is not configured. Set the Supabase URL and publishable key, or enable demo mode." />
        )}
      </Card>
      <p className="mt-6 text-center text-xs text-muted">By continuing you agree to book responsibly and cancel within each salon&apos;s notice period.</p>
    </div>
  );
}
