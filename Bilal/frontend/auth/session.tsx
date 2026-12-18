'use client';
/**
 * Client-side session. Real mode: Google OAuth through Supabase Auth (PKCE),
 * the Supabase access token is sent to our API as a Bearer token.
 * Demo mode: a signed demo token for a fictional customer, owner or staff member.
 */
import { type SupabaseClient, createClient } from '@supabase/supabase-js';
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, errorMessage } from '../../../shared/frontend/api';
import type { Me, Membership, User } from '../../../shared/frontend/types';

export type DemoPersona = 'customer' | 'owner' | 'staff';
type Status = 'loading' | 'anonymous' | 'authenticated';
type Session = {
  status: Status;
  token: string | null;
  user: User | null;
  memberships: Membership[];
  error: string;
  demoMode: boolean;
  googleEnabled: boolean;
  signInDemo: (persona: DemoPersona) => Promise<void>;
  signInWithGoogle: (next?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const DEMO_KEY = 'velora.demo-token';
const SessionContext = createContext<Session | null>(null);

let browserClient: SupabaseClient | null | undefined;
function supabaseClient(): SupabaseClient | null {
  if (browserClient !== undefined) return browserClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  browserClient = typeof window !== 'undefined' && url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null;
  return browserClient;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
  const supabase = demoMode ? null : supabaseClient();
  const [status, setStatus] = useState<Status>('loading');
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async (next: string | null) => {
    setToken(next);
    if (!next) {
      setMe(null);
      setStatus('anonymous');
      return;
    }
    try {
      setMe(await apiRequest<Me>('/auth/me', { token: next }));
      setStatus('authenticated');
      setError('');
    } catch (e) {
      localStorage.removeItem(DEMO_KEY);
      setMe(null);
      setToken(null);
      setStatus('anonymous');
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    if (demoMode) {
      void load(localStorage.getItem(DEMO_KEY));
      return;
    }
    if (!supabase) {
      setStatus('anonymous');
      return;
    }
    // Fires once with the current session, then on every sign-in / token refresh / sign-out.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => void load(session?.access_token ?? null));
    return () => data.subscription.unsubscribe();
  }, [demoMode, supabase, load]);

  const signInDemo = useCallback(async (persona: DemoPersona) => {
    setStatus('loading');
    try {
      const { token: demoToken } = await apiRequest<{ token: string }>('/auth/demo', { method: 'POST', body: { persona } });
      localStorage.setItem(DEMO_KEY, demoToken);
      await load(demoToken);
    } catch (e) {
      setError(errorMessage(e));
      setStatus('anonymous');
    }
  }, [load]);

  const signInWithGoogle = useCallback(async (next = '/') => {
    if (!supabase) return;
    const redirectTo = `${window.location.origin}/login?next=${encodeURIComponent(next)}`;
    const { error: oauthError } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (oauthError) setError(oauthError.message);
  }, [supabase]);

  const signOut = useCallback(async () => {
    localStorage.removeItem(DEMO_KEY);
    await supabase?.auth.signOut();
    await load(null);
  }, [supabase, load]);

  const refresh = useCallback(() => load(token), [load, token]);

  const value = useMemo<Session>(() => ({
    status, token, user: me?.user ?? null, memberships: me?.memberships ?? [], error, demoMode, googleEnabled: Boolean(supabase),
    signInDemo, signInWithGoogle, signOut, refresh,
  }), [status, token, me, error, demoMode, supabase, signInDemo, signInWithGoogle, signOut, refresh]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}
