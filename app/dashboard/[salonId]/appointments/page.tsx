import { Suspense } from 'react';
import { AppointmentsPage } from '../../../../Hashim/frontend/salon/appointments-page';

export default function Page() {
  return (
    <Suspense>
      <AppointmentsPage />
    </Suspense>
  );
}
