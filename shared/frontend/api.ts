/** Thin, typed wrapper around fetch for the Velora REST API. */

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3001/api';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Extra payload, e.g. the conflicting bookings returned with a 409. */
    public readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export type RequestOptions = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; token?: string | null; signal?: AbortSignal };

export async function apiRequest<T>(path: string, { method = 'GET', body, token, signal }: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      cache: 'no-store',
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError(0, 'Cannot reach the Velora API. Is the backend running?');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const issues = data?.issues as { path: string; message: string }[] | undefined;
    const message = issues?.length
      ? issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join(' · ')
      : (Array.isArray(data?.message) ? data.message.join(' · ') : data?.message) || `Request failed (${response.status})`;
    throw new ApiError(response.status, message, data ?? {});
  }
  return data as T;
}

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');
