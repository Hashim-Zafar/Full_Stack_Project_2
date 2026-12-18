import { Suspense } from 'react';
import { BookingFlow } from '../../../../Hashim/frontend/booking/booking-flow';

export const metadata = { title: 'Book an appointment' };

export default function Page() {
  return (
    <Suspense>
      <BookingFlow />
    </Suspense>
  );
}
