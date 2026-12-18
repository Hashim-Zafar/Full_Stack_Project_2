export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3001/api';
export async function api<T>(
  path: string,
  options: { token?: string | null; method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const response = await fetch(BASE + path, {
    method: options.method || 'GET',
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.token ? { Authorization: 'Bearer ' + options.token } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
    cache: 'no-store',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new ApiError(
      response.status,
      Array.isArray(data?.message) ? data.message.join('; ') : data?.message || 'Request failed.',
    );
  return data as T;
}
export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
