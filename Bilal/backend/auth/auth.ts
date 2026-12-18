import {
  CanActivate,
  Controller,
  createParamDecorator,
  ExecutionContext,
  Get,
  Injectable,
  NotFoundException,
  Post,
  Body,
  UseGuards,
  UnauthorizedException,
  ForbiddenException,
  Module,
} from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { Database, InjectDb, demoEnabled } from '../../../shared/db/database';
import { DEMO_CUSTOMER, DEMO_PROVIDER } from '../../../shared/db/seed';
import { parse } from '../../../shared/validation';
import { users } from './schema';
import { publicSupabaseConfig } from '../../../shared/config/environment';

export type Profile = typeof users.$inferSelect;
export type Identity = { email: string; id: string; profile: Profile | null; name: string };
const secret = randomBytes(32);
const roleSchema = z.enum(['customer', 'provider']);
const sign = (payload: string) => createHmac('sha256', secret).update(payload).digest('base64url');

@Injectable()
export class AuthService {
  constructor(@InjectDb() private readonly db: Database) {}
  demoToken(role: 'customer' | 'provider') {
    if (!demoEnabled()) throw new NotFoundException();
    const id = role === 'customer' ? DEMO_CUSTOMER : DEMO_PROVIDER;
    const payload = Buffer.from(JSON.stringify({ id, exp: Date.now() + 86400000 })).toString(
      'base64url',
    );
    return { token: 'demo.' + payload + '.' + sign(payload) };
  }
  async verify(token: string): Promise<Identity> {
    let id: string;
    let email: string;
    let name = 'New member';
    if (token.startsWith('demo.') && demoEnabled()) {
      try {
        const [, payload, signature, extra] = token.split('.');
        if (!payload || !signature || extra) throw Error();
        const expected = Buffer.from(sign(payload));
        const actual = Buffer.from(signature);
        if (actual.length !== expected.length || !timingSafeEqual(expected, actual)) throw Error();
        const claim = JSON.parse(Buffer.from(payload, 'base64url').toString());
        if (claim.exp < Date.now() || ![DEMO_CUSTOMER, DEMO_PROVIDER].includes(claim.id))
          throw Error();
        id = claim.id;
        email = id + '@example.test';
      } catch {
        throw new UnauthorizedException('Demo session expired. Sign in again.');
      }
    } else {
      const { url, key } = publicSupabaseConfig();
      if (!url || !key) throw new UnauthorizedException('Sign in is not configured.');
      const supabase = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user?.email || !data.user.email_confirmed_at)
        throw new UnauthorizedException('Invalid or expired session.');
      id = data.user.id;
      email = data.user.email;
      name = String(data.user.user_metadata?.full_name || 'New member').slice(0, 120);
    }
    const [profile] = await this.db.select().from(users).where(eq(users.id, id));
    return { id, email, name: profile?.name || name, profile: profile ?? null };
  }
  async register(identity: Identity, input: unknown) {
    if (identity.profile) return identity.profile;
    const body = parse(
      z.object({ name: z.string().trim().min(2).max(120), role: roleSchema }),
      input,
    );
    await this.db
      .insert(users)
      .values({ id: identity.id, ...body })
      .onConflictDoNothing();
    const [profile] = await this.db.select().from(users).where(eq(users.id, identity.id));
    return profile;
  }
}
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    const token = req.headers.authorization;
    if (typeof token !== 'string' || !token.startsWith('Bearer '))
      throw new UnauthorizedException('Please sign in.');
    req.identity = await this.auth.verify(token.slice(7));
    return true;
  }
}
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): Identity => ctx.switchToHttp().getRequest().identity,
);
export function requireProfile(identity: Identity, role?: Profile['role']): Profile {
  if (!identity.profile) throw new ForbiddenException('Create a profile first.');
  if (role && identity.profile.role !== role)
    throw new ForbiddenException('This action is not available to your role.');
  return identity.profile;
}
@Controller('auth')
class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('demo') demo(@Body() body: unknown) {
    return this.auth.demoToken(parse(z.object({ role: roleSchema }), body).role);
  }
  @UseGuards(AuthGuard) @Get('me') me(@CurrentUser() identity: Identity) {
    return identity;
  }
  @UseGuards(AuthGuard) @Post('profile') register(
    @CurrentUser() identity: Identity,
    @Body() body: unknown,
  ) {
    return this.auth.register(identity, body);
  }
}
@Module({
  providers: [AuthService, AuthGuard],
  controllers: [AuthController],
  exports: [AuthService, AuthGuard],
})
export class AuthModule {}
