import { Module } from '@nestjs/common';
import { SalonManagementModule } from '../../Shahab/backend/salon-management.module';
import { AvailabilityService } from './availability/availability.service';
import { AvailabilityController, CustomerBookingsController, SalonBookingsController } from './booking.controller';
import { BookingsService } from './bookings/bookings.service';
import { EmailTransport } from './notifications/email.transport';
import { NotificationJobs } from './notifications/notification.jobs';
import { OutboxService } from './notifications/outbox.service';
import { WaitlistService } from './waitlist/waitlist.service';

/** Hashim — booking engine (availability, booking lifecycle, waitlist, notifications). */
@Module({
  imports: [SalonManagementModule],
  controllers: [AvailabilityController, CustomerBookingsController, SalonBookingsController],
  providers: [AvailabilityService, BookingsService, WaitlistService, OutboxService, EmailTransport, NotificationJobs],
  exports: [BookingsService],
})
export class BookingEngineModule {}
