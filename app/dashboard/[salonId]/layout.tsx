import type { ReactNode } from 'react';
import { DashboardLayout } from '../../../Shahab/frontend/dashboard/dashboard-shell';

export const metadata = { title: 'Dashboard' };

export default function Layout({ children }: { children: ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}
