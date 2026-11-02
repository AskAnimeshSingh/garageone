import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  CalendarDays,
  ClipboardList,
  FileSearch,
  LayoutDashboard,
  LogOut,
  Search,
  Users,
  Wrench,
  Car,
  FileSignature,
  Package,
  Truck,
  ShoppingCart,
  Calculator,
  UserCog,
  Megaphone,
  Shield,
  UserPlus,
  BarChart3,
  ScrollText,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { useAuthStore } from '@/shared/stores/authStore'
import { ROLE_LABELS } from '@/shared/types'
import { Button } from '@/shared/components/ui/Button'
import { useRealtime } from '@/shared/hooks/useRealtime'
import { usePermissions } from '@/shared/hooks/usePermissions'
import type { Permission } from '@/shared/rbac/permissions'
import { useMemo } from 'react'

type NavItem = {
  to: string
  labelKey: string
  icon: LucideIcon
  end?: boolean
  permission: Permission
}

const navGroups: Array<{ titleKey: string; items: NavItem[] }> = [
  {
    titleKey: 'nav.groupOperations',
    items: [
      { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true, permission: 'dashboard:view' },
      { to: '/repair-orders', labelKey: 'nav.repairOrders', icon: ClipboardList, permission: 'repair_orders:read' },
      { to: '/bookings', labelKey: 'nav.bookings', icon: CalendarDays, permission: 'bookings:read' },
      { to: '/customers', labelKey: 'nav.customers', icon: Users, permission: 'customers:read' },
      { to: '/vehicles', labelKey: 'nav.vehicles', icon: Car, permission: 'vehicles:read' },
      { to: '/estimations', labelKey: 'nav.estimations', icon: FileSignature, permission: 'estimations:read' },
      { to: '/inspections', labelKey: 'nav.inspections', icon: FileSearch, permission: 'inspections:read' },
      { to: '/reports', labelKey: 'nav.reports', icon: BarChart3, permission: 'dashboard:view' },
    ],
  },
  {
    titleKey: 'nav.groupInventory',
    items: [
      { to: '/parts', labelKey: 'nav.parts', icon: Package, permission: 'parts:read' },
      { to: '/suppliers', labelKey: 'nav.suppliers', icon: Truck, permission: 'suppliers:read' },
      { to: '/purchase-orders', labelKey: 'nav.purchaseOrders', icon: ShoppingCart, permission: 'purchase_orders:read' },
    ],
  },
  {
    titleKey: 'nav.groupBusiness',
    items: [
      { to: '/accounting', labelKey: 'nav.accounting', icon: Calculator, permission: 'accounting:read' },
      { to: '/hr', labelKey: 'nav.hr', icon: UserCog, permission: 'hr:read' },
      { to: '/crm', labelKey: 'nav.crm', icon: Megaphone, permission: 'crm:read' },
    ],
  },
  {
    titleKey: 'nav.groupSystem',
    items: [
      { to: '/users', labelKey: 'nav.users', icon: UserPlus, permission: 'users:read' },
      { to: '/settings/audit', labelKey: 'nav.audit', icon: ScrollText, permission: 'users:read' },
      { to: '/settings/security', labelKey: 'nav.security', icon: Shield, permission: 'settings:security' },
    ],
  },
]

export function AppLayout() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const { can, permissions } = usePermissions()
  useRealtime()

  const visibleGroups = useMemo(
    () =>
      navGroups
        .map((g) => ({
          ...g,
          items: g.items.filter((item) => can(item.permission)),
        }))
        .filter((g) => g.items.length > 0),
    // permissions identity drives can(); include can for lint
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [permissions],
  )

  const toggleLang = () => {
    void i18n.changeLanguage(i18n.language === 'ar' ? 'en' : 'ar')
  }

  const signOut = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-steel-50 lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="z-30 flex flex-col border-b border-steel-800 bg-steel-950 text-white lg:sticky lg:top-0 lg:h-svh lg:border-b-0 lg:border-r lg:border-steel-800">
        <div className="flex shrink-0 items-center gap-3 px-4 py-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-accent-500">
            <Wrench className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.18em] text-steel-300 uppercase">GarageOne</p>
            <p className="truncate text-sm font-semibold">{t('common.adminPanel')}</p>
          </div>
        </div>

        {/* Mobile: compact horizontal strip */}
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:hidden">
          {visibleGroups.flatMap((g) => g.items).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm no-underline whitespace-nowrap transition',
                  isActive
                    ? 'bg-white/10 text-white'
                    : 'text-steel-300 hover:bg-white/5 hover:text-white',
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {t(item.labelKey)}
            </NavLink>
          ))}
        </nav>

        {/* Desktop: grouped scrollable nav */}
        <nav className="hidden min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-2 pb-2 lg:flex">
          {visibleGroups.map((group) => (
            <div key={group.titleKey} className="space-y-1">
              <p className="px-3 text-[10px] font-semibold tracking-[0.16em] text-steel-500 uppercase">
                {t(group.titleKey)}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm leading-none no-underline transition',
                        isActive
                          ? 'bg-white/10 font-medium text-white'
                          : 'text-steel-300 hover:bg-white/5 hover:text-white',
                      )
                    }
                  >
                    <item.icon className="h-4 w-4 shrink-0 stroke-[1.75]" />
                    <span className="truncate leading-none">{t(item.labelKey)}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-auto hidden shrink-0 border-t border-white/10 bg-steel-950 p-4 lg:block">
          <p className="truncate text-sm font-medium">{user?.name}</p>
          <p className="truncate text-xs text-steel-400">{user ? ROLE_LABELS[user.role] : ''}</p>
          <p className="mt-1 truncate text-xs text-steel-500">{user?.branchName}</p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3 w-full justify-start text-steel-300 hover:bg-white/5 hover:text-white"
            onClick={signOut}
          >
            <LogOut className="h-4 w-4" />
            {t('common.signOut')}
          </Button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-steel-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-steel-400" />
            <input
              placeholder={t('header.searchPlaceholder')}
              className="h-10 w-full rounded-md border border-steel-200 bg-steel-50 pr-3 pl-9 text-sm outline-none focus:border-steel-400 focus:bg-white"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const q = (e.target as HTMLInputElement).value.trim()
                  navigate(q ? `/repair-orders?q=${encodeURIComponent(q)}` : '/repair-orders')
                }
              }}
            />
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Button variant="secondary" size="sm" onClick={toggleLang} type="button">
              {i18n.language === 'ar' ? 'EN' : 'AR'}
            </Button>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-steel-900">{user?.name}</p>
              <p className="text-xs text-steel-500">{user?.tenantName}</p>
            </div>
            <Button variant="secondary" size="sm" className="lg:hidden" onClick={signOut}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
