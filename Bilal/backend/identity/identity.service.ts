import { Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { publicSupabaseConfig } from '../../../shared/config/environment';
import { type Database, InjectDb, demoEnabled } from '../../../shared/db/database';
import { DEMO_USERS, type DemoPersona } from '../../../shared/db/seed';
import { salons } from '../../../Shahab/backend/salons/salon.schema';
import { issueDemoToken, verifyDemoToken } from './demo-tokens';
import { profiles, salonMembers } from './identity.schema';
import { ROLE_RANK, type AuthUser, type MemberRole, type SalonAccess } from './identity.types';

type VerifiedClaims = { id: string; email: string; fullName: string; avatarUrl: string | null };

@Injectable()
export class IdentityService {
  private readonly logger = new Logger(IdentityService.name);
  private supabase?: SupabaseClient;

  constructor(@InjectDb() private readonly db: Database) {}

  // ---------------------------------------------------------------- tokens

  issueDemoToken(persona: DemoPersona) {
    if (!demoEnabled()) throw new NotFoundException();
    return { token: issueDemoToken(persona), user: DEMO_USERS[persona] };
  }

  /**
   * Authentication: proves WHO the caller is.
   * Real mode verifies the Supabase access token (issued after Google OAuth)
   * with getClaims(), which checks the JWT signature against Supabase's JWKS.
   */
  async authenticate(token: string): Promise<AuthUser> {
    const claims = await this.verify(token);
    return this.ensureProfile(claims);
  }

  private async verify(token: string): Promise<VerifiedClaims> {
    if (token.startsWith('demo.')) {
      const userId = demoEnabled() ? verifyDemoToken(token) : null;
      if (!userId) throw new UnauthorizedException('Your demo session expired. Please sign in again.');
      const demo = Object.values(DEMO_USERS).find((u) => u.id === userId)!;
      return { id: demo.id, email: demo.email, fullName: demo.fullName, avatarUrl: null };
    }

    const { data, error } = await this.client().auth.getClaims(token);
    const claims = data?.claims;
    if (error || !claims?.sub || !claims.email) throw new UnauthorizedException('Invalid or expired session.');
    const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
    return {
      id: claims.sub,
      email: claims.email,
      fullName: String(meta.full_name || meta.name || claims.email.split('@')[0]).slice(0, 120),
      avatarUrl: typeof meta.avatar_url === 'string' ? meta.avatar_url : null,
    };
  }

  private client(): SupabaseClient {
    if (this.supabase) return this.supabase;
    const { url, key } = publicSupabaseConfig();
    if (!url || !key) throw new UnauthorizedException('Google sign-in is not configured on the server.');
    this.supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    return this.supabase;
  }

  /** First sign-in creates the profile and claims any pending salon invitations for that email. */
  private async ensureProfile(claims: VerifiedClaims): Promise<AuthUser> {
    const [existing] = await this.db.select().from(profiles).where(eq(profiles.id, claims.id));
    if (existing) return pick(existing);

    const created = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(profiles)
        .values({ id: claims.id, email: claims.email, fullName: claims.fullName, avatarUrl: claims.avatarUrl })
        .onConflictDoNothing()
        .returning();
      await tx
        .update(salonMembers)
        .set({ userId: claims.id, status: 'active' })
        .where(and(isNull(salonMembers.userId), sql`lower(${salonMembers.email}) = lower(${claims.email})`));
      return row ?? (await tx.select().from(profiles).where(eq(profiles.id, claims.id)))[0];
    });
    this.logger.log(`New profile ${created.id}`);
    return pick(created);
  }

  // --------------------------------------------------------------- profile

  async me(user: AuthUser) {
    const memberships = await this.db
      .select({
        salonId: salons.id, salonName: salons.name, salonSlug: salons.slug, salonStatus: salons.status,
        role: salonMembers.role, staffId: salonMembers.staffId,
      })
      .from(salonMembers)
      .innerJoin(salons, eq(salons.id, salonMembers.salonId))
      .where(and(eq(salonMembers.userId, user.id), eq(salonMembers.status, 'active')))
      .orderBy(salons.name);
    return { user, memberships };
  }

  async updateProfile(user: AuthUser, input: { fullName?: string; phone?: string | null }) {
    const [row] = await this.db.update(profiles).set(input).where(eq(profiles.id, user.id)).returning();
    return pick(row);
  }

  // ---------------------------------------------------------- authorization

  /**
   * Authorization: decides WHAT the caller may do in a salon.
   * Returns null when the user is not an active member with at least `minRole`.
   */
  async salonAccess(userId: string, salonId: string, minRole: MemberRole): Promise<SalonAccess | null> {
    const [member] = await this.db
      .select({ role: salonMembers.role, staffId: salonMembers.staffId })
      .from(salonMembers)
      .where(and(eq(salonMembers.salonId, salonId), eq(salonMembers.userId, userId), eq(salonMembers.status, 'active')));
    if (!member || ROLE_RANK[member.role] < ROLE_RANK[minRole]) return null;
    return { salonId, role: member.role, staffId: member.staffId };
  }
}

const pick = (p: typeof profiles.$inferSelect): AuthUser => ({
  id: p.id, email: p.email, fullName: p.fullName, phone: p.phone, avatarUrl: p.avatarUrl,
});
