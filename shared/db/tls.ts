import { X509Certificate } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export function databaseTls(url: string, file = process.env.SUPABASE_CA_FILE) {
  const host = new URL(url).hostname;
  if (!host.endsWith('.supabase.com') && !host.endsWith('.supabase.co')) return {};
  const path = resolve(file || 'prod-supabase.cer');
  if (!file && !existsSync(path)) return { ssl: 'verify-full' as const };
  // X509Certificate accepts PEM or binary DER. Only trust this CA for Supabase Postgres.
  const root = new X509Certificate(readFileSync(path));
  if (!root.ca)
    throw new Error('Expected a server root CA certificate from Supabase Database Settings.');
  return { ssl: { ca: root.toString(), rejectUnauthorized: true } };
}
