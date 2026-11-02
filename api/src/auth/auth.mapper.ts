import type { User } from '@prisma/client';
import { enumToApi } from '../common/enum.util';
import { permissionsForRole } from '../common/rbac/permissions';
import type { AuthUserResponse } from './auth.types';

type UserWithRelations = User & {
  branch: { id: string; name: string };
  tenant: { id: string; name: string };
};

export function mapAuthUser(user: UserWithRelations): AuthUserResponse {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: enumToApi(user.role),
    branchId: user.branchId,
    branchName: user.branch.name,
    tenantId: user.tenantId,
    tenantName: user.tenant.name,
    twoFactorEnabled: user.twoFactorEnabled,
    permissions: permissionsForRole(user.role),
  };
}
