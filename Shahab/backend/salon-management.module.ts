import { Module } from '@nestjs/common';
import { CatalogService } from './catalog/catalog.service';
import { AnalyticsService } from './clients/analytics.service';
import { ClientsService } from './clients/clients.service';
import { SalonDirectory } from './salon-directory.service';
import {
  CategoriesController, SalonManagementController, SalonRegistrationController,
} from './salon-management.controller';
import { SalonsService } from './salons/salons.service';
import { TeamService } from './team/team.service';

/** Shahab — salon management (tenant onboarding, catalogue, workforce, clients, analytics). */
@Module({
  controllers: [CategoriesController, SalonRegistrationController, SalonManagementController],
  providers: [SalonsService, CatalogService, TeamService, ClientsService, AnalyticsService, SalonDirectory],
  exports: [SalonDirectory],
})
export class SalonManagementModule {}
