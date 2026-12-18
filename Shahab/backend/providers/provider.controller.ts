import { Body, Controller, Get, Param, Put, Query, UseGuards, Module } from '@nestjs/common';
import { AuthModule, AuthGuard, CurrentUser, Identity, requireProfile } from '../../../Bilal/backend/auth/auth';
import { ProviderService, categories } from './provider.service';
@Controller('providers')
class ProviderController {
  constructor(private readonly service: ProviderService) {}
  @Get() search(@Query() query: unknown) { return this.service.search(query); }
  @Get('categories') categories() { return categories; }
  @UseGuards(AuthGuard) @Get('me') own(@CurrentUser() identity: Identity) { return this.service.own(requireProfile(identity,'provider').id); }
  @UseGuards(AuthGuard) @Put('me') save(@CurrentUser() identity: Identity,@Body() data: unknown) { return this.service.save(requireProfile(identity,'provider').id,data); }
  @UseGuards(AuthGuard) @Get('me/stats') stats(@CurrentUser() identity: Identity) { return this.service.stats(requireProfile(identity,'provider').id); }
  @Get(':id') detail(@Param('id') id: string) { return this.service.detail(id); }
}
@Module({ imports:[AuthModule], providers:[ProviderService], controllers:[ProviderController], exports:[ProviderService] })
export class ProvidersModule {}
