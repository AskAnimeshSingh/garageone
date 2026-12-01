import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/shared/stores/authStore'
import { isPlatformAdmin } from '@/shared/utils/portalAccess'

/** Workshop Panel is the customer product — platform staff must stay in Super Panel. */
export function WorkshopRoute() {
  const user = useAuthStore((s) => s.user)
  if (isPlatformAdmin(user)) {
    return <Navigate to="/platform" replace />
  }
  return <Outlet />
}
