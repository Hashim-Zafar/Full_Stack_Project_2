import type { NextConfig } from 'next';
import { publicSupabaseConfig } from './shared/config/environment';

const supabase = publicSupabaseConfig();
const config: NextConfig = {
  turbopack: { root: process.cwd() },
  env: {
    NEXT_PUBLIC_SUPABASE_URL: supabase.url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabase.key,
    NEXT_PUBLIC_DEMO_MODE: process.env.DATABASE_URL
      ? 'false'
      : process.env.NEXT_PUBLIC_DEMO_MODE || 'false',
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3001/api',
  },
};
export default config;
