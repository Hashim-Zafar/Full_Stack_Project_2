import './globals.css';
import { SessionProvider } from '../Bilal/frontend/session';
export const metadata = {
  title: 'Bloom — salons & wellness',
  description: 'Discover beauty and wellness appointments near you.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
