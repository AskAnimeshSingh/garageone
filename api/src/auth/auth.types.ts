import type { UserRole } from '@prisma/client';
import type { Permission } from '../common/rbac/permissions';
import type { WorkshopScope } from '../common/workshop-scope';

export interface AuthWorkshop {
  id: string;
  name: string;
  code: string;
  city: string;
}

export interface AuthUserResponse {
  id: string;
  email: string;
  name: string;
  role: string;
  roleId: string | null;
  roleName: string | null;
  branchId: string;
  branchName: string;
  tenantId: string;
  tenantName: string;
  twoFactorEnabled: boolean;
  permissions: Permission[];
  /** All assigned role ids (includes primary). */
  roleIds: string[];
  /** System role keys from assignments (e.g. TECHNICIAN). */
  assignedRoleKeys: string[];
  /** Owner / Super Admin can monitor all workshops in the tenant. */
  canSwitchWorkshops: boolean;
  workshops: AuthWorkshop[];
  /** Product this login belongs to. */
  portal: 'platform' | 'workshop';
  isPlatformAdmin: boolean;
  tenantStatus: string;
  subscriptionState: 'active' | 'trial' | 'suspended' | 'expired' | 'inactive';
  subscriptionEndsAt: string | null;
  planCode: string;
  planFeatures: string[];
}

export interface RequestUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  roleId: string | null;
  branchId: string;
  tenantId: string;
  permissions: Permission[];
  /** Modules included in the owner's subscription plan. */
  planFeatures: string[];
  /** Set per-request by WorkshopScopeInterceptor from X-Workshop-Id. */
  workshopScope?: WorkshopScope;
}

export interface JwtPayload {
  sub: string;
  email: string;
  branchId: string;
  tenantId: string;
}
