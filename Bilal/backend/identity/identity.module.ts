import { Global, Module } from '@nestjs/common';
import { AuthGuard, OptionalAuthGuard, SalonAccessGuard } from './guards';
import { AuthController, MembersController } from './identity.controller';
import { IdentityService } from './identity.service';
import { MembersService } from './members.service';

/**
 * Global so every feature module can use @Authenticated() and @SalonRole()
 * without re-importing. This is the platform's single security boundary.
 */
@Global()
@Module({
  controllers: [AuthController, MembersController],
  providers: [IdentityService, MembersService, AuthGuard, OptionalAuthGuard, SalonAccessGuard],
  exports: [IdentityService, AuthGuard, OptionalAuthGuard, SalonAccessGuard],
})
export class IdentityModule {}
