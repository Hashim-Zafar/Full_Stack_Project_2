import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import { ZodPipe, uuidParam } from '../../../shared/http/zod.pipe';
import { Authenticated, CurrentSalon, CurrentUser, SalonRole } from './guards';
import { IdentityService } from './identity.service';
import type { AuthUser, SalonAccess } from './identity.types';
import { MembersService } from './members.service';

const demoLoginSchema = z.object({ persona: z.enum(['customer', 'owner', 'staff']) });
const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{6,20}$/, 'Enter a valid phone number').nullable().optional(),
});
const inviteSchema = z.object({
  email: z.email().max(254),
  role: z.enum(['manager', 'staff']),
  staffId: z.uuid().nullable().optional(),
});
const updateMemberSchema = z.object({ role: z.enum(['manager', 'staff']).optional(), staffId: z.uuid().nullable().optional() });

@Controller('auth')
export class AuthController {
  constructor(private readonly identity: IdentityService) {}

  /** Demo mode only: sign in as a fictional customer, salon owner or staff member. */
  @Post('demo')
  demo(@Body(new ZodPipe(demoLoginSchema)) body: z.infer<typeof demoLoginSchema>) {
    return this.identity.issueDemoToken(body.persona);
  }

  @Get('me')
  @Authenticated()
  me(@CurrentUser() user: AuthUser) {
    return this.identity.me(user);
  }

  @Patch('me')
  @Authenticated()
  update(@CurrentUser() user: AuthUser, @Body(new ZodPipe(updateProfileSchema)) body: z.infer<typeof updateProfileSchema>) {
    return this.identity.updateProfile(user, body);
  }
}

@Controller('manage/salons/:salonId/members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @SalonRole('manager')
  list(@CurrentSalon() salon: SalonAccess) {
    return this.members.list(salon.salonId);
  }

  @Post()
  @SalonRole('owner')
  invite(@CurrentSalon() salon: SalonAccess, @Body(new ZodPipe(inviteSchema)) body: z.infer<typeof inviteSchema>) {
    return this.members.invite(salon, body);
  }

  @Patch(':memberId')
  @SalonRole('owner')
  update(
    @CurrentSalon() salon: SalonAccess,
    @Param('memberId', uuidParam) memberId: string,
    @Body(new ZodPipe(updateMemberSchema)) body: z.infer<typeof updateMemberSchema>,
  ) {
    return this.members.update(salon, memberId, body);
  }

  @Delete(':memberId')
  @SalonRole('owner')
  remove(@CurrentSalon() salon: SalonAccess, @CurrentUser() user: AuthUser, @Param('memberId', uuidParam) memberId: string) {
    return this.members.remove(salon, user, memberId);
  }
}
