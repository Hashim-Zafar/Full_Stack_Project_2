import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException,
  UseGuards, applyDecorators, createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { z } from 'zod';
import { IdentityService } from './identity.service';
import type { AuthenticatedRequest, AuthUser, MemberRole, SalonAccess } from './identity.types';

function bearer(req: AuthenticatedRequest): string | null {
  const header = req.headers.authorization;
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

/** Rejects the request with 401 unless it carries a valid session token. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly identity: IdentityService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearer(req);
    if (!token) throw new UnauthorizedException('Please sign in.');
    req.user = await this.identity.authenticate(token);
    return true;
  }
}

/** Attaches the user when a valid token is present but never blocks the request. */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly identity: IdentityService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearer(req);
    if (token) req.user = await this.identity.authenticate(token).catch(() => undefined);
    return true;
  }
}

const MIN_ROLE = 'velora:min-salon-role';

/**
 * Tenant isolation. Reads `:salonId` from the route and checks that the
 * signed-in user is a member of THAT salon with at least the required role.
 * Every /manage/salons/:salonId/* endpoint goes through this guard, so one
 * salon can never read or change another salon's data.
 */
@Injectable()
export class SalonAccessGuard implements CanActivate {
  constructor(private readonly identity: IdentityService, private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const minRole = this.reflector.getAllAndOverride<MemberRole>(MIN_ROLE, [context.getHandler(), context.getClass()]) ?? 'staff';
    const salonId = z.uuid().safeParse(req.params.salonId);
    if (!req.user) throw new UnauthorizedException('Please sign in.');
    if (!salonId.success) throw new ForbiddenException('Unknown salon.');
    const access = await this.identity.salonAccess(req.user.id, salonId.data, minRole);
    if (!access) throw new ForbiddenException(`This action needs the "${minRole}" role in this salon.`);
    req.salonAccess = access;
    return true;
  }
}

/** Requires sign-in. */
export const Authenticated = () => UseGuards(AuthGuard);

/** Requires sign-in AND membership of the route's salon with at least `minRole`. */
export const SalonRole = (minRole: MemberRole) => applyDecorators(SetMetadata(MIN_ROLE, minRole), UseGuards(AuthGuard, SalonAccessGuard));

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const user = ctx.switchToHttp().getRequest<AuthenticatedRequest>().user;
  if (!user) throw new UnauthorizedException('Please sign in.');
  return user;
});

export const OptionalUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser | undefined => ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);

export const CurrentSalon = createParamDecorator((_: unknown, ctx: ExecutionContext): SalonAccess => {
  const access = ctx.switchToHttp().getRequest<AuthenticatedRequest>().salonAccess;
  if (!access) throw new ForbiddenException('Salon access was not checked for this route.');
  return access;
});
