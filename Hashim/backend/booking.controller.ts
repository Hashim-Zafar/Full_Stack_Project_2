import { Body, Controller, Delete, Get, Header, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { ZodPipe, uuidParam } from '../../shared/http/zod.pipe';
import { Authenticated, CurrentSalon, CurrentUser, SalonRole } from '../../Bilal/backend/identity/guards';
import type { AuthUser, SalonAccess } from '../../Bilal/backend/identity/identity.types';
import {
  availabilityDaysSchema, availabilitySchema, calendarSchema, createBookingSchema, customerCancelSchema, myBookingsSchema,
  rescheduleSchema, salonBookingsSchema, salonCancelSchema, waitlistSchema,
  type AvailabilityDaysInput, type AvailabilityInput, type CreateBookingInput, type WaitlistInput,
} from './bookings/booking.dto';
import { BookingsService } from './bookings/bookings.service';
import { OutboxService } from './notifications/outbox.service';
import { WaitlistService } from './waitlist/waitlist.service';

/** Public: open slots for a cart (no login needed to browse times). */
@Controller('availability')
export class AvailabilityController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  slots(@Body(new ZodPipe(availabilitySchema)) body: AvailabilityInput) {
    return this.bookings.slots(body);
  }

  @Post('days')
  days(@Body(new ZodPipe(availabilityDaysSchema)) body: AvailabilityDaysInput) {
    return this.bookings.days(body);
  }
}

/** Customer-side booking endpoints. */
@Controller()
export class CustomerBookingsController {
  constructor(private readonly bookings: BookingsService, private readonly waitlist: WaitlistService) {}

  @Post('bookings')
  @Authenticated()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(createBookingSchema)) body: CreateBookingInput) {
    return this.bookings.create(user, body);
  }

  @Get('me/bookings')
  @Authenticated()
  mine(@CurrentUser() user: AuthUser, @Query(new ZodPipe(myBookingsSchema)) q: z.infer<typeof myBookingsSchema>) {
    return this.bookings.mine(user, q.scope);
  }

  @Get('bookings/:bookingId')
  @Authenticated()
  detail(@CurrentUser() user: AuthUser, @Param('bookingId', uuidParam) id: string) {
    return this.bookings.detailFor(user, id);
  }

  @Post('bookings/:bookingId/cancel')
  @Authenticated()
  cancel(@CurrentUser() user: AuthUser, @Param('bookingId', uuidParam) id: string, @Body(new ZodPipe(customerCancelSchema)) body: { reason: string }) {
    return this.bookings.cancelByCustomer(user, id, body.reason);
  }

  @Post('bookings/:bookingId/reschedule')
  @Authenticated()
  reschedule(@CurrentUser() user: AuthUser, @Param('bookingId', uuidParam) id: string, @Body(new ZodPipe(rescheduleSchema)) body: { startsAt: Date }) {
    return this.bookings.rescheduleByCustomer(user, id, body.startsAt);
  }

  @Post('waitlist')
  @Authenticated()
  joinWaitlist(@CurrentUser() user: AuthUser, @Body(new ZodPipe(waitlistSchema)) body: WaitlistInput) {
    return this.waitlist.join(user, body);
  }

  @Get('me/waitlist')
  @Authenticated()
  myWaitlist(@CurrentUser() user: AuthUser) {
    return this.waitlist.mine(user);
  }

  @Delete('waitlist/:entryId')
  @Authenticated()
  leaveWaitlist(@CurrentUser() user: AuthUser, @Param('entryId', uuidParam) id: string) {
    return this.waitlist.leave(user, id);
  }
}

/** Salon dashboard: calendar and appointment management (tenant-scoped). */
@Controller('manage/salons/:salonId')
export class SalonBookingsController {
  constructor(private readonly bookings: BookingsService, private readonly outbox: OutboxService) {}

  @Get('calendar')
  @SalonRole('staff')
  calendar(@CurrentSalon() salon: SalonAccess, @Query(new ZodPipe(calendarSchema)) q: { date: string }) {
    return this.bookings.calendar(salon, q.date);
  }

  @Get('bookings')
  @SalonRole('staff')
  list(@CurrentSalon() salon: SalonAccess, @Query(new ZodPipe(salonBookingsSchema)) q: z.infer<typeof salonBookingsSchema>) {
    return this.bookings.forSalon(salon, q);
  }

  @Post('bookings/:bookingId/cancel')
  @SalonRole('staff')
  cancel(@CurrentSalon() salon: SalonAccess, @CurrentUser() user: AuthUser, @Param('bookingId', uuidParam) id: string, @Body(new ZodPipe(salonCancelSchema)) body: { reason: string }) {
    return this.bookings.cancelBySalon(salon, user, id, body.reason);
  }

  @Post('bookings/:bookingId/reschedule')
  @SalonRole('staff')
  reschedule(@CurrentSalon() salon: SalonAccess, @CurrentUser() user: AuthUser, @Param('bookingId', uuidParam) id: string, @Body(new ZodPipe(rescheduleSchema)) body: { startsAt: Date }) {
    return this.bookings.rescheduleBySalon(salon, user, id, body.startsAt);
  }

  @Post('bookings/:bookingId/complete')
  @SalonRole('staff')
  complete(@CurrentSalon() salon: SalonAccess, @CurrentUser() user: AuthUser, @Param('bookingId', uuidParam) id: string) {
    return this.bookings.markCompleted(salon, user, id);
  }

  @Post('bookings/:bookingId/no-show')
  @SalonRole('staff')
  noShow(@CurrentSalon() salon: SalonAccess, @CurrentUser() user: AuthUser, @Param('bookingId', uuidParam) id: string) {
    return this.bookings.markNoShow(salon, user, id);
  }

  @Get('notifications')
  @SalonRole('manager')
  notifications(@CurrentSalon() salon: SalonAccess) {
    return this.outbox.forSalon(salon.salonId);
  }

  @Get('notifications/:notificationId/preview')
  @SalonRole('manager')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async preview(@CurrentSalon() salon: SalonAccess, @Param('notificationId', uuidParam) id: string) {
    const html = await this.outbox.preview(salon.salonId, id);
    if (!html) throw new NotFoundException();
    return html;
  }
}
