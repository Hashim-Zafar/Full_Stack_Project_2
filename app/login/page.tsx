import { Suspense } from 'react';
import { LoginPage } from '../../Bilal/frontend/auth/login-page';

export const metadata = { title: 'Sign in' };

export default function Page() {
  return (
    <Suspense>
      <LoginPage />
    </Suspense>
  );
}
