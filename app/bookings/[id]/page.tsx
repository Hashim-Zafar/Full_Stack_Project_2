import { Suspense } from 'react';
import { BookingDetailPage } from '../../../Hashim/frontend/booking/booking-detail-page';

export const metadata = { title: 'Your booking' };

export default function Page() {
  return (
    <Suspense>
      <BookingDetailPage />
    </Suspense>
  );
}
