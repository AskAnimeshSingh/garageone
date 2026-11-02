import { Navigate, Outlet } from 'react-router-dom'
import { usePermissions } from '@/shared/hooks/usePermissions'
import type { Permission } from '@/shared/rbac/permissions'

export function PermissionRoute({
  anyOf,
}: {
  anyOf: Permission[]
}) {
  const { canAny } = usePermissions()
  if (!canAny(anyOf)) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}
