import { Body, Controller, Get, Module, Param, Post, UseGuards } from '@nestjs/common';
import { AuthModule, AuthGuard, CurrentUser, Identity, requireProfile } from '../auth/auth';
import { ProvidersModule } from '../../../Shahab/backend/providers/provider.controller';
import { EngagementService } from './engagement.service';
@Controller()
class EngagementController {
  constructor(private readonly service:EngagementService) {}
  @Get('providers/:id/reviews') reviews(@Param('id') id:string) { return this.service.getReviews(id); }
  @UseGuards(AuthGuard) @Get('requests/:id/messages') messages(@CurrentUser() u:Identity,@Param('id') id:string) { return this.service.getMessages(requireProfile(u),id); }
  @UseGuards(AuthGuard) @Post('requests/:id/messages') send(@CurrentUser() u:Identity,@Param('id') id:string,@Body() body:unknown) { return this.service.send(requireProfile(u),id,body); }
  @UseGuards(AuthGuard) @Post('requests/:id/review') review(@CurrentUser() u:Identity,@Param('id') id:string,@Body() body:unknown) { return this.service.review(requireProfile(u),id,body); }
  @UseGuards(AuthGuard) @Post('reviews/:id/reply') reply(@CurrentUser() u:Identity,@Param('id') id:string,@Body() body:unknown) { return this.service.reply(requireProfile(u),id,body); }
  @UseGuards(AuthGuard) @Post('providers/:id/view') track(@CurrentUser() u:Identity,@Param('id') id:string) { return this.service.track(requireProfile(u),id); }
  @UseGuards(AuthGuard) @Post('recommendations') recommend(@CurrentUser() u:Identity,@Body() body:unknown) { return this.service.recommend(requireProfile(u),body); }
}
@Module({imports:[AuthModule,ProvidersModule],providers:[EngagementService],controllers:[EngagementController]})
export class EngagementModule {}
