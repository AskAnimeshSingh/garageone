import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/shared/stores/authStore'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { isPlatformAdmin } from '@/shared/utils/portalAccess'

/** Super Panel is for GarageOne seller staff only. */
export function PlatformRoute() {
  const user = useAuthStore((s) => s.user)
  const { can } = usePermissions()

  if (!isPlatformAdmin(user) || !can('platform:admin')) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}
