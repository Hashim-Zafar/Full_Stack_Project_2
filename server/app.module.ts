import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { DatabaseModule } from '../shared/db/database';
import { AuthModule } from '../Bilal/backend/auth/auth';
import { ProvidersModule } from '../Shahab/backend/providers/provider.controller';
import { RequestsModule } from '../Hashim/backend/requests/request.controller';
import { EngagementModule } from '../Bilal/backend/engagement/engagement.controller';
@Module({
  imports:[DatabaseModule,AuthModule,ProvidersModule,RequestsModule,EngagementModule],
  controllers:[HealthController],
})
export class AppModule {}
