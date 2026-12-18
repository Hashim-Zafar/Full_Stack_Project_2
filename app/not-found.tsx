import { LinkButton } from '../shared/frontend/ui';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="font-display text-7xl font-semibold text-brand">404</p>
      <h1 className="mt-4 text-3xl font-semibold">This page took the day off</h1>
      <p className="mt-2 text-muted">The page you're looking for doesn't exist or has moved.</p>
      <div className="mt-6"><LinkButton href="/">Back to Velora</LinkButton></div>
    </div>
  );
}
