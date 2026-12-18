import { Suspense } from 'react';
import { SearchPage } from '../../Bilal/frontend/marketplace/search-page';

export const metadata = { title: 'Find a salon' };

export default function Page() {
  return (
    <Suspense>
      <SearchPage />
    </Suspense>
  );
}
