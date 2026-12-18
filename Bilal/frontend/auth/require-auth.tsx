'use client';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { LockKeyhole } from 'lucide-react';
import { EmptyState, LinkButton, Spinner } from '../../../shared/frontend/ui';
import { useSession } from './session';

/** Renders children only for signed-in users; otherwise shows a sign-in prompt that returns here. */
export function RequireAuth({ children, message = 'Sign in to continue.' }: { children: ReactNode; message?: string }) {
  const { status } = useSession();
  const path = usePathname();
  if (status === 'loading') return <Spinner />;
  if (status === 'anonymous') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState icon={<LockKeyhole className="size-5" />} title="You're not signed in" action={<LinkButton href={`/login?next=${encodeURIComponent(path)}`}>Sign in</LinkButton>}>
          {message}
        </EmptyState>
      </div>
    );
  }
  return <>{children}</>;
}
