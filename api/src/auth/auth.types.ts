import type { UserRole } from '@prisma/client';
import type { Permission } from '../common/rbac/permissions';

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
}

export interface JwtPayload {
  sub: string;
  email: string;
  branchId: string;
  tenantId: string;
}
