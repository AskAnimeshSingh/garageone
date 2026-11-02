import { useAuthStore } from '@/shared/stores/authStore'
import {
  hasAnyPermission,
  hasPermission,
  permissionsForRole,
  type Permission,
} from '@/shared/rbac/permissions'

export function usePermissions() {
  const user = useAuthStore((s) => s.user)
  const permissions =
    user?.permissions?.length
      ? user.permissions
      : user
        ? permissionsForRole(user.role)
        : []

  return {
    permissions,
    role: user?.role,
    can: (permission: Permission) => hasPermission(permissions, permission),
    canAny: (required: Permission[]) => hasAnyPermission(permissions, required),
  }
}
