import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DatabaseModule } from '../shared/db/database';
import { ApiExceptionFilter } from '../shared/http/database-errors.filter';
import { RequestIdMiddleware } from '../shared/http/request-id.middleware';
import { CustomerExperienceModule } from '../Bilal/backend/customer-experience.module';
import { IdentityModule } from '../Bilal/backend/identity/identity.module';
import { BookingEngineModule } from '../Hashim/backend/booking-engine.module';
import { SalonManagementModule } from '../Shahab/backend/salon-management.module';
import { HealthController } from './health.controller';

/**
 * Modular monolith: one deployable API, internally split into feature
 * modules owned by different team members.
 *
 *   IdentityModule            (Bilal)  authentication + tenant authorization — global
 *   CustomerExperienceModule  (Bilal)  marketplace, reviews, favourites, AI assistant
 *   SalonManagementModule     (Shahab) onboarding, services, team, schedules, clients, analytics
 *   BookingEngineModule       (Hashim) availability, bookings, waitlist, notifications
 */
@Module({
  imports: [
    DatabaseModule,
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: Number(process.env.RATE_LIMIT_PER_MINUTE || 300) }],
    }),
    IdentityModule,
    CustomerExperienceModule,
    SalonManagementModule,
    BookingEngineModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*path');
  }
}
