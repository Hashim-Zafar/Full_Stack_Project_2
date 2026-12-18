import { Module } from '@nestjs/common';
import { DatabaseModule } from '../shared/db/database';
import { AuthModule } from '../Bilal/backend/auth/auth';
import { Community } from '../Bilal/backend/engagement/community';
import { Assistant } from '../Bilal/backend/engagement/assistant';
import { Studio } from '../Shahab/backend/studio';
import { Appointments } from '../Hashim/backend/appointments';
import { MailWorker } from '../Hashim/backend/mail';
import { HealthController } from './health.controller';
@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [HealthController, Community, Studio, Appointments],
  providers: [Assistant, MailWorker],
})
export class AppModule {}
