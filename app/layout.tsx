import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AssistantWidget } from '../Bilal/frontend/assistant/assistant-widget';
import { SessionProvider } from '../Bilal/frontend/auth/session';
import { SiteFooter, SiteHeader } from '../shared/frontend/site-chrome';
import { ToastProvider } from '../shared/frontend/ui';
// Self-hosted variable fonts (bundled from npm, so builds work offline).
import '@fontsource-variable/fraunces';
import '@fontsource-variable/inter';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Velora — Book salons, spas and barbers', template: '%s · Velora' },
  description: 'Discover top-rated salons, spas and barbers in Pakistan and book online in seconds.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <SessionProvider>
          <ToastProvider>
            <SiteHeader />
            <main>{children}</main>
            <SiteFooter />
            <AssistantWidget />
          </ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
