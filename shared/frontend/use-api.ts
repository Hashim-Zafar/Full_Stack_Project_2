'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from '../../Bilal/frontend/auth/session';
import { type RequestOptions, apiRequest, errorMessage } from './api';

/**
 * Loads `path` and re-loads when it changes. Pass null to skip.
 * With `auth: true` it waits for the session and sends the user's token.
 */
export function useApi<T>(path: string | null, { auth = false }: { auth?: boolean } = {}) {
  const { token, status } = useSession();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(path));
  const [version, setVersion] = useState(0);

  const waiting = auth && status === 'loading';
  useEffect(() => {
    if (!path || waiting) return;
    if (auth && !token) {
      setLoading(false);
      setError('Please sign in.');
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    apiRequest<T>(path, { token: auth ? token : token ?? undefined, signal: controller.signal })
      .then((result) => {
        setData(result);
        setError('');
      })
      .catch((e) => {
        if ((e as Error).name !== 'AbortError') setError(errorMessage(e));
      })
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [path, token, auth, waiting, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, loading: loading || waiting, reload, setData };
}

/** Imperative calls (POST/PUT/…) with the current user's token. */
export function useApiClient() {
  const { token } = useSession();
  const tokenRef = useRef(token);
  tokenRef.current = token;
  return useCallback(<T,>(path: string, options: Omit<RequestOptions, 'token'> = {}) => apiRequest<T>(path, { ...options, token: tokenRef.current }), []);
}
