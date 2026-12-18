import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { z } from 'zod';
import { ZodPipe, uuidParam } from '../../shared/http/zod.pipe';
import { Authenticated, CurrentSalon, CurrentUser, SalonRole } from '../../Bilal/backend/identity/guards';
import type { AuthUser, SalonAccess } from '../../Bilal/backend/identity/identity.types';
import { CatalogService, serviceSchema, updateServiceSchema, type ServiceInput } from './catalog/catalog.service';
import { AnalyticsService } from './clients/analytics.service';
import { ClientsService } from './clients/clients.service';
import { createSalonSchema, openingHoursSchema, updateSalonSchema, type CreateSalonInput, type UpdateSalonInput } from './salons/salon.dto';
import { SalonsService } from './salons/salons.service';
import {
  rangeQuerySchema, shiftsSchema, staffSchema, staffServicesSchema, timeOffSchema, updateStaffSchema,
  type StaffInput, type TimeOffInput,
} from './team/team.dto';
import { TeamService } from './team/team.service';

/** Public platform data. */
@Controller('categories')
export class CategoriesController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list() {
    return this.catalog.listCategories();
  }
}

/** Registration and the list of salons the user can manage. */
@Controller('manage/salons')
export class SalonRegistrationController {
  constructor(private readonly salons: SalonsService) {}

  @Get()
  @Authenticated()
  mine(@CurrentUser() user: AuthUser) {
    return this.salons.mine(user.id);
  }

  @Post()
  @Authenticated()
  create(@CurrentUser() user: AuthUser, @Body(new ZodPipe(createSalonSchema)) body: CreateSalonInput) {
    return this.salons.create(user, body);
  }
}

/** Everything under /manage/salons/:salonId is tenant-scoped by SalonAccessGuard. */
@Controller('manage/salons/:salonId')
export class SalonManagementController {
  constructor(
    private readonly salons: SalonsService,
    private readonly catalog: CatalogService,
    private readonly team: TeamService,
    private readonly clients: ClientsService,
    private readonly analytics: AnalyticsService,
  ) {}

  // --- profile & settings ----------------------------------------------------
  @Get()
  @SalonRole('staff')
  get(@CurrentSalon() salon: SalonAccess) {
    return this.salons.get(salon.salonId);
  }

  @Patch()
  @SalonRole('manager')
  update(@CurrentSalon() salon: SalonAccess, @Body(new ZodPipe(updateSalonSchema)) body: UpdateSalonInput) {
    return this.salons.update(salon, body);
  }

  @Put('hours')
  @SalonRole('manager')
  setHours(@CurrentSalon() salon: SalonAccess, @Body(new ZodPipe(z.object({ hours: openingHoursSchema }))) body: { hours: z.infer<typeof openingHoursSchema> }) {
    return this.salons.setHours(salon, body.hours);
  }

  @Get('launch-checklist')
  @SalonRole('staff')
  checklist(@CurrentSalon() salon: SalonAccess) {
    return this.salons.launchChecklist(salon.salonId);
  }

  @Post('publish')
  @SalonRole('owner')
  publish(@CurrentSalon() salon: SalonAccess) {
    return this.salons.publish(salon);
  }

  @Post('unpublish')
  @SalonRole('owner')
  unpublish(@CurrentSalon() salon: SalonAccess) {
    return this.salons.unpublish(salon);
  }

  // --- services ----------------------------------------------------------------
  @Get('services')
  @SalonRole('staff')
  listServices(@CurrentSalon() salon: SalonAccess) {
    return this.catalog.list(salon.salonId);
  }

  @Post('services')
  @SalonRole('manager')
  createService(@CurrentSalon() salon: SalonAccess, @Body(new ZodPipe(serviceSchema)) body: ServiceInput) {
    return this.catalog.create(salon, body);
  }

  @Patch('services/:serviceId')
  @SalonRole('manager')
  updateService(@CurrentSalon() salon: SalonAccess, @Param('serviceId', uuidParam) id: string, @Body(new ZodPipe(updateServiceSchema)) body: Partial<ServiceInput>) {
    return this.catalog.update(salon, id, body);
  }

  @Delete('services/:serviceId')
  @SalonRole('manager')
  removeService(@CurrentSalon() salon: SalonAccess, @Param('serviceId', uuidParam) id: string) {
    return this.catalog.remove(salon, id);
  }

  // --- team ----------------------------------------------------------------------
  @Get('staff')
  @SalonRole('staff')
  listStaff(@CurrentSalon() salon: SalonAccess) {
    return this.team.list(salon.salonId);
  }

  @Post('staff')
  @SalonRole('manager')
  createStaff(@CurrentSalon() salon: SalonAccess, @Body(new ZodPipe(staffSchema)) body: StaffInput) {
    return this.team.create(salon, body);
  }

  @Patch('staff/:staffId')
  @SalonRole('manager')
  updateStaff(@CurrentSalon() salon: SalonAccess, @Param('staffId', uuidParam) id: string, @Body(new ZodPipe(updateStaffSchema)) body: Partial<StaffInput>) {
    return this.team.update(salon, id, body);
  }

  @Delete('staff/:staffId')
  @SalonRole('manager')
  removeStaff(@CurrentSalon() salon: SalonAccess, @Param('staffId', uuidParam) id: string) {
    return this.team.remove(salon, id);
  }

  @Put('staff/:staffId/services')
  @SalonRole('manager')
  setStaffServices(@CurrentSalon() salon: SalonAccess, @Param('staffId', uuidParam) id: string, @Body(new ZodPipe(staffServicesSchema)) body: { serviceIds: string[] }) {
    return this.team.setServices(salon, id, body.serviceIds);
  }

  @Put('staff/:staffId/shifts')
  @SalonRole('manager')
  setShifts(@CurrentSalon() salon: SalonAccess, @Param('staffId', uuidParam) id: string, @Body(new ZodPipe(shiftsSchema)) body: z.infer<typeof shiftsSchema>) {
    return this.team.setShifts(salon, id, body.shifts);
  }

  // --- leave -------------------------------------------------------------------
  @Get('time-off')
  @SalonRole('staff')
  listTimeOff(@CurrentSalon() salon: SalonAccess, @Query(new ZodPipe(rangeQuerySchema)) q: z.infer<typeof rangeQuerySchema>) {
    return this.team.listTimeOff(salon.salonId, q.from, q.to);
  }

  @Post('time-off')
  @SalonRole('manager')
  addTimeOff(@CurrentSalon() salon: SalonAccess, @CurrentUser() user: AuthUser, @Body(new ZodPipe(timeOffSchema)) body: TimeOffInput) {
    return this.team.addTimeOff(salon, user, body);
  }

  @Delete('time-off/:timeOffId')
  @SalonRole('manager')
  removeTimeOff(@CurrentSalon() salon: SalonAccess, @Param('timeOffId', uuidParam) id: string) {
    return this.team.removeTimeOff(salon, id);
  }

  // --- clients & analytics ------------------------------------------------------
  @Get('clients')
  @SalonRole('staff')
  listClients(@CurrentSalon() salon: SalonAccess, @Query(new ZodPipe(z.object({ q: z.string().max(100).optional() }))) q: { q?: string }) {
    return this.clients.list(salon.salonId, q.q);
  }

  @Get('clients/:customerId')
  @SalonRole('staff')
  client(@CurrentSalon() salon: SalonAccess, @Param('customerId', uuidParam) id: string) {
    return this.clients.detail(salon.salonId, id);
  }

  @Put('clients/:customerId/notes')
  @SalonRole('staff')
  saveNotes(@CurrentSalon() salon: SalonAccess, @Param('customerId', uuidParam) id: string, @Body(new ZodPipe(z.object({ notes: z.string().max(4000) }))) body: { notes: string }) {
    return this.clients.saveNotes(salon.salonId, id, body.notes);
  }

  @Get('analytics')
  @SalonRole('manager')
  overview(@CurrentSalon() salon: SalonAccess, @Query(new ZodPipe(z.object({ days: z.coerce.number().int().refine((d) => [7, 30, 90].includes(d)).default(30) }))) q: { days: number }) {
    return this.analytics.overview(salon.salonId, q.days);
  }
}
