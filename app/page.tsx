import { BookingOverview } from '../Hashim/frontend/overview';
import { SalonOverview } from '../Shahab/frontend/overview';
import { MarketplaceOverview } from '../Bilal/frontend/overview';

export const dynamic = 'force-dynamic';

async function apiIsOnline() {
  const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:3001/api';
  try {
    const reply = await fetch(`${base.replace(/\/$/, '')}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    const body = await reply.json();
    return reply.ok && body.status === 'ok';
  } catch {
    return false;
  }
}

export default async function Home() {
  const healthy = await apiIsOnline();
  return (
    <main>
      <header>
        <p className="eyebrow">Development foundation</p>
        <h1>Salon Booking Platform</h1>
        <p>This starter connects Next.js to NestJS. Feature modules will be implemented in the next phases.</p>
        <p className="status" role="status">API: {healthy ? 'Connected' : 'Offline — start the API on port 3001'}</p>
      </header>
      <section aria-label="Feature ownership" className="modules">
        <BookingOverview />
        <SalonOverview />
        <MarketplaceOverview />
      </section>
    </main>
  );
}
