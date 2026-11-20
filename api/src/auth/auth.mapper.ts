import type { Role, User, UserRoleAssignment } from '@prisma/client';
import { enumToApi } from '../common/enum.util';
import { resolvePermissionsUnion } from '../common/rbac/permissions';
import { canSwitchWorkshops } from '../common/workshop-scope';
import type { AuthUserResponse, AuthWorkshop } from './auth.types';

type UserWithRelations = User & {
  branch: { id: string; name: string };
  tenant: { id: string; name: string };
  roleDefinition?: Role | null;
  roleAssignments?: Array<UserRoleAssignment & { role: Role }>;
};

export function mapAuthUser(
  user: UserWithRelations,
  workshops: AuthWorkshop[] = [],
): AuthUserResponse {
  const assignments = user.roleAssignments ?? [];
  const extraRoles = assignments.map((a) => ({
    key: a.role.key,
    permissions: a.role.permissions,
  }));
  const permissions = resolvePermissionsUnion(
    user.role,
    user.roleDefinition?.permissions,
    extraRoles,
  );
  const roleIds = assignments.length
    ? assignments.map((a) => a.roleId)
    : user.roleId
      ? [user.roleId]
      : [];
  const assignedRoleKeys = [
    ...new Set(
      assignments
        .map((a) => a.role.key)
        .filter((k): k is string => Boolean(k)),
    ),
  ];
  const canSwitch = canSwitchWorkshops(user.role);
  const list =
    workshops.length > 0
      ? workshops
      : [
          {
            id: user.branch.id,
            name: user.branch.name,
            code: '',
            city: '',
          },
        ];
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
    roleIds,
    assignedRoleKeys,
    canSwitchWorkshops: canSwitch,
    workshops: canSwitch ? list : list.filter((w) => w.id === user.branchId),
  };
}
