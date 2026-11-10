import type { Role, User } from '@prisma/client';
import { enumToApi } from '../common/enum.util';
import { resolvePermissions } from '../common/rbac/permissions';
import type { AuthUserResponse } from './auth.types';

type UserWithRelations = User & {
  branch: { id: string; name: string };
  tenant: { id: string; name: string };
  roleDefinition?: Role | null;
};

export function mapAuthUser(user: UserWithRelations): AuthUserResponse {
  const permissions = resolvePermissions(
    user.role,
    user.roleDefinition?.permissions,
  );
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: enumToApi(user.role),
    roleId: user.roleId ?? null,
    roleName: user.roleDefinition?.name ?? null,
    branchId: user.branchId,
    branchName: user.branch.name,
    tenantId: user.tenantId,
    tenantName: user.tenant.name,
    twoFactorEnabled: user.twoFactorEnabled,
    permissions,
  };
}
