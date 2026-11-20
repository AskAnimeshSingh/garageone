import { useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/shared/stores/authStore'
import { userCanSwitchWorkshops } from '@/shared/utils/workshopAccess'

export function ProtectedRoute() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const user = useAuthStore((s) => s.user)
  const refreshSession = useAuthStore((s) => s.refreshSession)
  const location = useLocation()
  const refreshed = useRef(false)
  const [ready, setReady] = useState(() => {
    if (!isAuthenticated || !user) return false
    // Allow immediate paint when session already has workshop metadata.
    if (userCanSwitchWorkshops(user)) {
      return Boolean(user.workshops?.length) && user.canSwitchWorkshops === true
    }
    return true
  })

  useEffect(() => {
    if (!isAuthenticated) {
      refreshed.current = false
      setReady(false)
      return
    }
    if (refreshed.current) {
      setReady(true)
      return
    }
    refreshed.current = true
    let cancelled = false
    void refreshSession().finally(() => {
      if (!cancelled) setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, refreshSession])

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-steel-50 text-sm text-steel-600">
        Loading workshop access…
      </div>
    )
  }

  return <Outlet />
}
