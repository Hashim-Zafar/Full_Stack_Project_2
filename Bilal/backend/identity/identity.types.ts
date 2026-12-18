import type { Request } from 'express';

export type MemberRole = 'owner' | 'manager' | 'staff';

/** Role hierarchy: a higher rank includes every permission of the lower ranks. */
export const ROLE_RANK: Record<MemberRole, number> = { staff: 1, manager: 2, owner: 3 };

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
};

/** The caller's permissions inside one salon (one tenant). */
export type SalonAccess = {
  salonId: string;
  role: MemberRole;
  /** Set when the member is also a professional on the salon's team. */
  staffId: string | null;
};

export type AuthenticatedRequest = Request & {
  id?: string;
  user?: AuthUser;
  salonAccess?: SalonAccess;
};
