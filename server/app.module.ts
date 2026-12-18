import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { BookingsModule } from '../Hashim/backend/bookings.module';
import { SalonManagementModule } from '../Shahab/backend/salon-management.module';
import { MarketplaceModule } from '../Bilal/backend/marketplace.module';

@Module({
  imports: [BookingsModule, SalonManagementModule, MarketplaceModule],
  controllers: [HealthController],
})
export class AppModule {}
