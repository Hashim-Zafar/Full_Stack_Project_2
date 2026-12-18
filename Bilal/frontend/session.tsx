'use client';
import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import { api, errorText } from '../../shared/frontend/api';
import { Identity, Role } from '../../shared/frontend/types';
type Session = {
  identity: Identity | null;
  token: string | null;
  loading: boolean;
  error: string;
  demo: boolean;
  googleReady: boolean;
  demoLogin: (role: Role) => Promise<void>;
  googleLogin: () => Promise<void>;
  logout: () => Promise<void>;
  register: (name: string, role: Role) => Promise<void>;
};
const Context = createContext<Session | null>(null);
function browserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (typeof window === 'undefined' || !url || !key) return null;
  const browser = window as Window & { bloomAuth?: ReturnType<typeof makeClient> };
  return (browser.bloomAuth ??= makeClient(url, key));
}

function makeClient(url: string, key: string) {
  return createClient(url, key, { auth: { flowType: 'pkce' } });
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState<Identity | null>(null),
    [token, setToken] = useState<string | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
  const supabase = demo ? null : browserClient();
  const load = useCallback(async (t: string | null) => {
    setLoading(true);
    setError('');
    setToken(t);
    try {
      setIdentity(t ? await api<Identity>('/auth/me', { token: t }) : null);
    } catch (e) {
      setIdentity(null);
      setToken(null);
      setError(errorText(e));
      localStorage.removeItem('bloom-demo-token');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (demo) {
      void load(localStorage.getItem('bloom-demo-token'));
      return;
    }
    if (!supabase) {
      setLoading(false);
      return;
    }
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      void load(session?.access_token ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, [demo, supabase, load]);
  async function demoLogin(role: Role) {
    setError('');
    try {
      const d = await api<{ token: string }>('/auth/demo', { method: 'POST', body: { role } });
      localStorage.setItem('bloom-demo-token', d.token);
      await load(d.token);
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function googleLogin() {
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + '' },
    });
    if (error) setError(error.message);
  }
  async function logout() {
    localStorage.removeItem('bloom-demo-token');
    await supabase?.auth.signOut();
    await load(null);
  }
  async function register(name: string, role: Role) {
    if (!token) return;
    try {
      await api('/auth/profile', { method: 'POST', token, body: { name, role } });
      await load(token);
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <Context.Provider
      value={{
        identity,
        token,
        loading,
        error,
        demo,
        googleReady: !!supabase,
        demoLogin,
        googleLogin,
        logout,
        register,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSession() {
  const value = useContext(Context);
  if (!value) throw Error('SessionProvider missing');
  return value;
}
