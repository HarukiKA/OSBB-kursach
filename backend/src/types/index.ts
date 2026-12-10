export type UserRole = 'owner' | 'staff' | 'admin';

export type ChargeMethod = 'per_m2' | 'fixed';

export type RequestStatus = 'new' | 'in_progress' | 'done';

export const USER_ROLES: readonly UserRole[] = ['owner', 'staff', 'admin'] as const;
export const CHARGE_METHODS: readonly ChargeMethod[] = ['per_m2', 'fixed'] as const;
export const REQUEST_STATUSES: readonly RequestStatus[] = ['new', 'in_progress', 'done'] as const;

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
}

