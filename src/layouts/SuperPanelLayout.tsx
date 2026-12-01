import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Building2,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Palette,
  ScrollText,
  ShieldCheck,
  Store,
  Users,
  Wrench,
} from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { useAuthStore } from '@/shared/stores/authStore'
import { useBranding } from '@/shared/hooks/useBranding'
import { ROLE_LABELS } from '@/shared/types'
import { Button } from '@/shared/components/ui/Button'

const NAV = [
  { to: '/platform', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/platform/owners', label: 'Owners', icon: Store },
  { to: '/platform/workshops', label: 'Workshops', icon: Building2 },
  { to: '/platform/plans', label: 'Plans', icon: CreditCard },
  { to: '/platform/branding', label: 'Branding', icon: Palette },
  { to: '/platform/subscriptions', label: 'Subscriptions', icon: ShieldCheck },
  { to: '/platform/users', label: 'Platform Users', icon: Users },
  { to: '/platform/audit', label: 'Audit', icon: ScrollText },
]

export function SuperPanelLayout() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const { appName, sidebarLogoSrc } = useBranding()

  const signOut = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-steel-50 text-steel-900">
      <aside className="app-sidebar-gradient fixed inset-y-0 start-0 z-30 hidden w-64 flex-col text-white lg:flex">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15">
            {sidebarLogoSrc ? (
              <img
                src={sidebarLogoSrc}
                alt={appName}
                className="h-8 w-8 object-contain"
              />
            ) : (
              <Wrench className="h-5 w-5" />
            )}
          </span>
          <div>
            <p className="truncate text-sm font-semibold tracking-tight">{appName}</p>
            <p className="text-[11px] uppercase tracking-[0.18em] text-white/70">
              Super Panel
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm no-underline transition',
                  isActive
                    ? 'bg-white font-medium text-[var(--app-sidebar)] shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white',
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/10 px-4 py-4">
          <p className="truncate text-sm font-medium">{user?.name}</p>
          <p className="truncate text-xs text-white/70">
            {user ? ROLE_LABELS[user.role] : ''}
          </p>
          <button
            type="button"
            onClick={signOut}
            className="mt-3 flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-steel-200 bg-white/95 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2">
              <Store className="h-4 w-4 text-steel-500" />
              <p className="text-sm font-semibold text-steel-900">
                Seller console
              </p>
              <span className="rounded-full bg-steel-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-steel-600">
                Commercial only
              </span>
            </div>
            <div className="flex items-center gap-2">
              <p className="hidden text-xs text-steel-500 sm:block">{user?.email}</p>
              <Button variant="secondary" size="sm" type="button" onClick={signOut}>
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          </div>

          {/* Mobile navigation */}
          <nav className="flex gap-1 overflow-x-auto border-t border-steel-100 px-3 py-2 lg:hidden">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs no-underline',
                    isActive
                      ? 'bg-[var(--app-sidebar)] font-medium text-white'
                      : 'text-steel-600 hover:bg-steel-100',
                  )
                }
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
