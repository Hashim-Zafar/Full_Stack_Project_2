import type { BookingStatus } from './types';

export const STATUS_TONE: Record<BookingStatus, 'brand' | 'success' | 'danger' | 'neutral'> = {
  confirmed: 'brand',
  completed: 'success',
  no_show: 'danger',
  cancelled: 'neutral',
};
export const STATUS_LABEL: Record<BookingStatus, string> = { confirmed: 'Confirmed', completed: 'Completed', no_show: 'No-show', cancelled: 'Cancelled' };
