import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { type Database, InjectDb } from '../../../shared/db/database';
import { staff } from '../../../Shahab/backend/team/team.schema';
import { profiles, salonMembers } from './identity.schema';
import type { AuthUser, MemberRole, SalonAccess } from './identity.types';

export type InviteMemberInput = { email: string; role: MemberRole; staffId?: string | null };

/** Team logins and permissions for a salon (who can open the dashboard). */
@Injectable()
export class MembersService {
  constructor(@InjectDb() private readonly db: Database) {}

  list(salonId: string) {
    return this.db
      .select({
        id: salonMembers.id, email: salonMembers.email, role: salonMembers.role, status: salonMembers.status,
        staffId: salonMembers.staffId, staffName: staff.name, fullName: profiles.fullName, createdAt: salonMembers.createdAt,
      })
      .from(salonMembers)
      .leftJoin(profiles, eq(profiles.id, salonMembers.userId))
      .leftJoin(staff, eq(staff.id, salonMembers.staffId))
      .where(eq(salonMembers.salonId, salonId))
      .orderBy(asc(salonMembers.createdAt));
  }

  /** Adds a member immediately if they already have an account, otherwise stores an invitation. */
  async invite(access: SalonAccess, input: InviteMemberInput) {
    if (input.role === 'owner') throw new BadRequestException('A salon has exactly one owner.');
    if (input.staffId) await this.assertStaffInSalon(access.salonId, input.staffId);
    const [user] = await this.db.select({ id: profiles.id }).from(profiles).where(sql`lower(${profiles.email}) = lower(${input.email})`);
    const [row] = await this.db
      .insert(salonMembers)
      .values({
        salonId: access.salonId, email: input.email.toLowerCase(), role: input.role, staffId: input.staffId ?? null,
        userId: user?.id ?? null, status: user ? 'active' : 'invited',
      })
      .onConflictDoNothing()
      .returning();
    if (!row) throw new ConflictException('That email is already on the team.');
    return row;
  }

  async update(access: SalonAccess, memberId: string, input: { role?: MemberRole; staffId?: string | null }) {
    const member = await this.find(access.salonId, memberId);
    if (member.role === 'owner') throw new ForbiddenException("The owner's role cannot be changed.");
    if (input.role === 'owner') throw new BadRequestException('A salon has exactly one owner.');
    if (input.staffId) await this.assertStaffInSalon(access.salonId, input.staffId);
    const [row] = await this.db.update(salonMembers).set(input).where(eq(salonMembers.id, memberId)).returning();
    return row;
  }

  async remove(access: SalonAccess, user: AuthUser, memberId: string) {
    const member = await this.find(access.salonId, memberId);
    if (member.role === 'owner') throw new ForbiddenException('The owner cannot be removed.');
    if (member.userId === user.id) throw new ForbiddenException('You cannot remove yourself.');
    await this.db.delete(salonMembers).where(eq(salonMembers.id, memberId));
    return { removed: true };
  }

  private async find(salonId: string, memberId: string) {
    const [member] = await this.db.select().from(salonMembers).where(and(eq(salonMembers.id, memberId), eq(salonMembers.salonId, salonId)));
    if (!member) throw new NotFoundException('Team member not found.');
    return member;
  }

  private async assertStaffInSalon(salonId: string, staffId: string) {
    const [row] = await this.db.select({ id: staff.id }).from(staff).where(and(eq(staff.id, staffId), eq(staff.salonId, salonId)));
    if (!row) throw new BadRequestException('That professional is not part of this salon.');
  }
}
