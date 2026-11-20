import { Link, Outlet, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut, Wrench } from 'lucide-react'
import { useAuthStore } from '@/shared/stores/authStore'
import { useBranding } from '@/shared/hooks/useBranding'
import { Button } from '@/shared/components/ui/Button'

export function PortalLayout() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const { appName } = useBranding()

  const signOut = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-steel-50">
      <header className="border-b border-steel-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--app-sidebar)] text-white">
              <Wrench className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-steel-900">{appName}</p>
              <p className="text-xs text-steel-500">Workshop portal</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden text-sm text-steel-600 sm:inline">
              {user?.name} · {user?.branchName}
            </span>
            <Link to="/">
              <Button type="button" variant="secondary" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Workshop panel
              </Button>
            </Link>
            <Button type="button" variant="secondary" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}