import { Module } from '@nestjs/common';
import { AssistantService } from './assistant/assistant.service';
import { AssistantController, EngagementController, MarketplaceController } from './customer-experience.controller';
import { EngagementService } from './engagement/engagement.service';
import { MarketplaceService } from './marketplace/marketplace.service';

/** Bilal — customer experience (marketplace discovery, reviews, favourites, AI assistant). */
@Module({
  controllers: [MarketplaceController, EngagementController, AssistantController],
  providers: [MarketplaceService, EngagementService, AssistantService],
})
export class CustomerExperienceModule {}
