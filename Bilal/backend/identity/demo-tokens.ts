import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { DEMO_USERS, type DemoPersona } from '../../../shared/db/seed';

/**
 * Demo mode lets examiners try every role without Google accounts.
 * A demo token is `demo.<payload>.<HMAC-SHA256 signature>` — the same idea as
 * a JWT: the server can verify it was issued by itself and has not expired.
 */
const SECRET = process.env.DEMO_TOKEN_SECRET || randomBytes(32).toString('hex');
const TTL_MS = 12 * 60 * 60 * 1000;

const sign = (payload: string) => createHmac('sha256', SECRET).update(payload).digest('base64url');

export function issueDemoToken(persona: DemoPersona): string {
  const payload = Buffer.from(JSON.stringify({ sub: DEMO_USERS[persona].id, exp: Date.now() + TTL_MS })).toString('base64url');
  return `demo.${payload}.${sign(payload)}`;
}

/** Returns the user id, or null when the token is malformed, forged or expired. */
export function verifyDemoToken(token: string): string | null {
  const [prefix, payload, signature, extra] = token.split('.');
  if (prefix !== 'demo' || !payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { sub: string; exp: number };
    const known = Object.values(DEMO_USERS).some((u) => u.id === claims.sub);
    return known && claims.exp > Date.now() ? claims.sub : null;
  } catch {
    return null;
  }
}
