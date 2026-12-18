import { Body, Controller, Get, Module, Param, Post, Query, UseGuards } from '@nestjs/common';
import { AuthModule, AuthGuard, CurrentUser, Identity, requireProfile } from '../../../Bilal/backend/auth/auth';
import { RequestService } from './request.service';
@UseGuards(AuthGuard)
@Controller('requests')
class RequestController {
  constructor(private readonly service: RequestService) {}
  @Get() list(@CurrentUser() u:Identity) { return this.service.list(requireProfile(u)); }
  @Post() create(@CurrentUser() u:Identity,@Body() body:unknown) { return this.service.create(requireProfile(u),body); }
  @Get(':id') detail(@CurrentUser() u:Identity,@Param('id') id:string) { return this.service.detail(requireProfile(u),id); }
  @Post(':id/quote') quote(@CurrentUser() u:Identity,@Param('id') id:string,@Body() body:unknown) { return this.service.quote(requireProfile(u),id,body); }
  @Post(':id/accept') accept(@CurrentUser() u:Identity,@Param('id') id:string) { return this.service.accept(requireProfile(u),id); }
  @Get(':id/availability') availability(@CurrentUser() u:Identity,@Param('id') id:string,@Query('date') date:unknown) { return this.service.availability(requireProfile(u),id,date); }
  @Post(':id/schedule') schedule(@CurrentUser() u:Identity,@Param('id') id:string,@Body() body:unknown) { return this.service.schedule(requireProfile(u),id,body); }
  @Post(':id/pay') pay(@CurrentUser() u:Identity,@Param('id') id:string) { return this.service.pay(requireProfile(u),id); }
  @Post(':id/complete') complete(@CurrentUser() u:Identity,@Param('id') id:string) { return this.service.finish(requireProfile(u),id); }
  @Post(':id/cancel') cancel(@CurrentUser() u:Identity,@Param('id') id:string,@Body() body:unknown) { return this.service.cancel(requireProfile(u),id,body); }
}
@Module({imports:[AuthModule],providers:[RequestService],controllers:[RequestController],exports:[RequestService]})
export class RequestsModule {}
