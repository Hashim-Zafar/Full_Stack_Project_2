// Only these public values may be included in the browser bundle.
export function publicSupabaseConfig(env: NodeJS.ProcessEnv = process.env) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || '';
  const candidate = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || '';
  let safe = candidate.startsWith('sb_publishable_');
  if (!safe && candidate.split('.').length === 3) {
    try {
      const claims = JSON.parse(Buffer.from(candidate.split('.')[1], 'base64url').toString('utf8'));
      safe = claims.role === 'anon';
    } catch {
      safe = false;
    }
  }
  return { url, key: safe ? candidate : '' };
}

export function allowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const list = (env.CORS_ORIGINS || env.WEB_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  return [
    ...new Set(
      list.map((value) => {
        const parsed = new URL(value);
        if (
          !['http:', 'https:'].includes(parsed.protocol) ||
          parsed.username ||
          parsed.password ||
          parsed.pathname !== '/' ||
          parsed.search ||
          parsed.hash
        ) {
          throw new Error(
            'CORS_ORIGINS must contain HTTP(S) origins without paths or credentials.',
          );
        }
        return parsed.origin;
      }),
    ),
  ];
}
