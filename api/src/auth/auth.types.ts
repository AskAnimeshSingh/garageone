import type { UserRole } from '@prisma/client';
import type { Permission } from '../common/rbac/permissions';

export interface AuthUserResponse {
  id: string;
  email: string;
  name: string;
  role: string;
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
  branchId: string;
  tenantId: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  branchId: string;
  tenantId: string;
}
