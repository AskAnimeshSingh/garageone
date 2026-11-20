import {
  Building2,
  Calculator,
  CalendarDays,
  Car,
  ClipboardList,
  FileSearch,
  FileSignature,
  HardHat,
  Kanban,
  KeyRound,
  LayoutDashboard,
  List,
  Megaphone,
  Package,
  Plus,
  ScrollText,
  Settings2,
  Shield,
  ShoppingCart,
  Truck,
  UserCog,
  UserPlus,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { Permission } from '@/shared/rbac/permissions'
import { moduleDashboards } from '@/modules/dashboard/moduleDashboardConfig'
import operationsIcon from '@/assets/workshop-icons/operations.svg'
import sparePartsIcon from '@/assets/workshop-icons/spare-parts.svg'
import accountingIcon from '@/assets/workshop-icons/accounting.svg'
import humanResourceIcon from '@/assets/workshop-icons/human-resource.svg'
import crmMarketingIcon from '@/assets/workshop-icons/crm-marketing.svg'

/** Level 3 — page / action inside a submodule */
export type NavPage = {
  to: string
  labelKey: string
  icon: LucideIcon
  end?: boolean
  permission: Permission
}

/** Level 2 — submodule (Bookings, Customers, …) */
export type NavGroup = {
  id: string
  labelKey: string
  icon: LucideIcon
  pages: NavPage[]
}

/** Level 1 — primary module icon */
export type NavModule = {
  id: string
  labelKey: string
  icon: LucideIcon
  /** Custom SVG asset for L1 rail (preferred over Lucide when set) */
  iconSrc?: string
  dashboardPath: string
  groups: NavGroup[]
  /** Pinned at bottom of L2 */
  reportsPath?: string
  reportsPermission?: Permission
  settingsPath?: string
  settingsPermission?: Permission
}

/** PRD 3-level nav: Icons → submodules → pages (flyout) */
export const navModules: NavModule[] = [
  {
    id: 'overview',
    labelKey: 'nav.moduleOverview',
    icon: LayoutDashboard,
    dashboardPath: moduleDashboards.overview.path,
    reportsPath: '/reports',
    reportsPermission: 'dashboard:view',
    settingsPath: '/settings/security',
    settingsPermission: 'settings:security',
    groups: [
      {
        id: 'home',
        labelKey: 'nav.dashboard',
        icon: LayoutDashboard,
        pages: [
          {
            to: '/',
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
            permission: 'dashboard:view',
          },
        ],
      },
    ],
  },
  {
    id: 'operations',
    labelKey: 'nav.moduleOperations',
    icon: Wrench,
    iconSrc: operationsIcon,
    dashboardPath: moduleDashboards.operations.path,
    reportsPath: '/m/operations/reports',
    reportsPermission: 'repair_orders:read',
    settingsPath: '/settings/security',
    settingsPermission: 'settings:security',
    groups: [
      {
        id: 'dashboard',
        labelKey: 'nav.dashboard',
        icon: LayoutDashboard,
        pages: [
          {
            to: '/m/operations',
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
            permission: 'repair_orders:read',
          },
        ],
      },
      {
        id: 'bookings',
        labelKey: 'nav.bookings',
        icon: CalendarDays,
        pages: [
          {
            to: '/bookings',
            labelKey: 'nav.allBookings',
            icon: List,
            end: true,
            permission: 'bookings:read',
          },
          {
            to: '/bookings/new',
            labelKey: 'nav.newBooking',
            icon: Plus,
            permission: 'bookings:write',
          },
        ],
      },
      {
        id: 'customers',
        labelKey: 'nav.customers',
        icon: Users,
        pages: [
          {
            to: '/customers',
            labelKey: 'nav.allCustomers',
            icon: List,
            end: true,
            permission: 'customers:read',
          },
          {
            to: '/customers/new',
            labelKey: 'nav.newCustomer',
            icon: Plus,
            permission: 'customers:write',
          },
        ],
      },
      {
        id: 'vehicles',
        labelKey: 'nav.vehicles',
        icon: Car,
        pages: [
          {
            to: '/vehicles',
            labelKey: 'nav.allVehicles',
            icon: List,
            end: true,
            permission: 'vehicles:read',
          },
          {
            to: '/vehicles/new',
            labelKey: 'nav.newVehicle',
            icon: Plus,
            permission: 'vehicles:write',
          },
        ],
      },
      {
        id: 'repair-orders',
        labelKey: 'nav.repairOrders',
        icon: ClipboardList,
        pages: [
          {
            to: '/repair-orders',
            labelKey: 'nav.allRepairOrders',
            icon: List,
            end: true,
            permission: 'repair_orders:read',
          },
          {
            to: '/repair-orders/new',
            labelKey: 'nav.newRepairOrder',
            icon: Plus,
            permission: 'repair_orders:write',
          },
          {
            to: '/job-board',
            labelKey: 'nav.jobBoard',
            icon: Kanban,
            permission: 'repair_orders:read',
          },
        ],
      },
      {
        id: 'inspections',
        labelKey: 'nav.inspections',
        icon: FileSearch,
        pages: [
          {
            to: '/inspections',
            labelKey: 'nav.allInspections',
            icon: List,
            end: true,
            permission: 'inspections:read',
          },
          {
            to: '/inspections/new',
            labelKey: 'nav.newInspection',
            icon: Plus,
            permission: 'inspections:write',
          },
        ],
      },
      {
        id: 'estimations',
        labelKey: 'nav.estimations',
        icon: FileSignature,
        pages: [
          {
            to: '/estimations',
            labelKey: 'nav.allEstimations',
            icon: List,
            end: true,
            permission: 'estimations:read',
          },
          {
            to: '/estimations/new',
            labelKey: 'nav.newEstimation',
            icon: Plus,
            permission: 'estimations:write',
          },
        ],
      },
      {
        id: 'technicians',
        labelKey: 'nav.technicians',
        icon: HardHat,
        pages: [
          {
            to: '/technicians',
            labelKey: 'nav.allTechnicians',
            icon: List,
            end: true,
            permission: 'technicians:read',
          },
          {
            to: '/technicians/new',
            labelKey: 'nav.newTechnician',
            icon: Plus,
            permission: 'technicians:write',
          },
        ],
      },
    ],
  },
  {
    id: 'parts',
    labelKey: 'nav.moduleParts',
    icon: Package,
    iconSrc: sparePartsIcon,
    dashboardPath: moduleDashboards.parts.path,
    reportsPath: '/m/parts/reports',
    reportsPermission: 'parts:read',
    settingsPath: '/settings/security',
    settingsPermission: 'settings:security',
    groups: [
      {
        id: 'dashboard',
        labelKey: 'nav.dashboard',
        icon: LayoutDashboard,
        pages: [
          {
            to: '/m/parts',
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
            permission: 'parts:read',
          },
        ],
      },
      {
        id: 'parts',
        labelKey: 'nav.parts',
        icon: Package,
        pages: [
          {
            to: '/parts',
            labelKey: 'nav.allParts',
            icon: List,
            end: true,
            permission: 'parts:read',
          },
          {
            to: '/parts/new',
            labelKey: 'nav.newPart',
            icon: Plus,
            permission: 'parts:write',
          },
        ],
      },
      {
        id: 'purchase-orders',
        labelKey: 'nav.purchaseOrders',
        icon: ShoppingCart,
        pages: [
          {
            to: '/purchase-orders',
            labelKey: 'nav.allPurchaseOrders',
            icon: List,
            permission: 'purchase_orders:read',
          },
        ],
      },
      {
        id: 'suppliers',
        labelKey: 'nav.suppliers',
        icon: Truck,
        pages: [
          {
            to: '/suppliers',
            labelKey: 'nav.allSuppliers',
            icon: List,
            permission: 'suppliers:read',
          },
        ],
      },
    ],
  },
  {
    id: 'accounting',
    labelKey: 'nav.moduleAccounting',
    icon: Calculator,
    iconSrc: accountingIcon,
    dashboardPath: moduleDashboards.accounting.path,
    reportsPath: '/m/accounting/reports',
    reportsPermission: 'accounting:read',
    settingsPath: '/settings/security',
    settingsPermission: 'settings:security',
    groups: [
      {
        id: 'dashboard',
        labelKey: 'nav.dashboard',
        icon: LayoutDashboard,
        pages: [
          {
            to: '/m/accounting',
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
            permission: 'accounting:read',
          },
        ],
      },
      {
        id: 'invoicing',
        labelKey: 'nav.accounting',
        icon: Calculator,
        pages: [
          {
            to: '/accounting',
            labelKey: 'nav.allInvoices',
            icon: List,
            permission: 'accounting:read',
          },
        ],
      },
    ],
  },
  {
    id: 'hr',
    labelKey: 'nav.moduleHr',
    icon: UserCog,
    iconSrc: humanResourceIcon,
    dashboardPath: moduleDashboards.hr.path,
    reportsPath: '/m/hr/reports',
    reportsPermission: 'hr:read',
    settingsPath: '/settings/security',
    settingsPermission: 'settings:security',
    groups: [
      {
        id: 'dashboard',
        labelKey: 'nav.dashboard',
        icon: LayoutDashboard,
        pages: [
          {
            to: '/m/hr',
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
            permission: 'hr:read',
          },
        ],
      },
      {
        id: 'employees',
        labelKey: 'nav.hr',
        icon: UserCog,
        pages: [
          {
            to: '/hr',
            labelKey: 'nav.allEmployees',
            icon: List,
            permission: 'hr:read',
          },
        ],
      },
    ],
  },
  {
    id: 'crm',
    labelKey: 'nav.moduleCrm',
    icon: Megaphone,
    iconSrc: crmMarketingIcon,
    dashboardPath: moduleDashboards.crm.path,
    reportsPath: '/m/crm/reports',
    reportsPermission: 'crm:read',
    settingsPath: '/settings/security',
    settingsPermission: 'settings:security',
    groups: [
      {
        id: 'dashboard',
        labelKey: 'nav.dashboard',
        icon: LayoutDashboard,
        pages: [
          {
            to: '/m/crm',
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
            permission: 'crm:read',
          },
        ],
      },
      {
        id: 'crm',
        labelKey: 'nav.crm',
        icon: Megaphone,
        pages: [
          {
            to: '/crm',
            labelKey: 'nav.crmConsole',
            icon: Megaphone,
            permission: 'crm:read',
          },
        ],
      },
    ],
  },
  {
    id: 'system',
    labelKey: 'nav.moduleSystem',
    icon: Settings2,
    dashboardPath: moduleDashboards.system.path,
    reportsPath: '/reports',
    reportsPermission: 'dashboard:view',
    settingsPath: '/settings/system',
    settingsPermission: 'platform:admin',
    groups: [
      {
        id: 'dashboard',
        labelKey: 'nav.dashboard',
        icon: LayoutDashboard,
        pages: [
          {
            to: '/m/system',
            labelKey: 'nav.dashboard',
            icon: LayoutDashboard,
            end: true,
            permission: 'users:read',
          },
        ],
      },
      {
        id: 'workshops',
        labelKey: 'nav.adminConsole',
        icon: Building2,
        pages: [
          {
            to: '/admin',
            labelKey: 'nav.adminConsole',
            icon: Building2,
            permission: 'platform:admin',
          },
        ],
      },
      {
        id: 'people',
        labelKey: 'nav.users',
        icon: UserPlus,
        pages: [
          {
            to: '/users',
            labelKey: 'nav.users',
            icon: UserPlus,
            permission: 'users:read',
          },
          {
            to: '/roles',
            labelKey: 'nav.roles',
            icon: KeyRound,
            permission: 'users:read',
          },
        ],
      },
      {
        id: 'security',
        labelKey: 'nav.security',
        icon: Shield,
        pages: [
          {
            to: '/settings/security',
            labelKey: 'nav.security',
            icon: Shield,
            permission: 'settings:security',
          },
          {
            to: '/settings/audit',
            labelKey: 'nav.audit',
            icon: ScrollText,
            permission: 'users:read',
          },
          {
            to: '/settings/system',
            labelKey: 'nav.systemSettings',
            icon: Settings2,
            permission: 'platform:admin',
          },
        ],
      },
    ],
  },
]

export function pathMatches(pathname: string, to: string, end?: boolean) {
  if (end) return pathname === to
  if (to === '/') return pathname === '/'
  return pathname === to || pathname.startsWith(`${to}/`)
}

/** Active check that keeps `/bookings/new` from lighting up "All bookings". */
export function pageIsActive(pathname: string, page: NavPage) {
  if (page.end) {
    return (
      pathname === page.to ||
      (page.to !== '/' &&
        pathname.startsWith(`${page.to}/`) &&
        !pathname.startsWith(`${page.to}/new`))
    )
  }
  return pathMatches(pathname, page.to, false)
}

export function findModuleIdForPath(pathname: string): string {
  const m = pathname.match(/^\/m\/([^/]+)/)
  if (m?.[1] && navModules.some((mod) => mod.id === m[1])) return m[1]

  let best: { id: string; len: number } | null = null
  for (const mod of navModules) {
    for (const group of mod.groups) {
      for (const page of group.pages) {
        if (!pageIsActive(pathname, page)) continue
        const len = page.to.length
        if (!best || len > best.len) best = { id: mod.id, len }
      }
    }
    if (mod.reportsPath && pathMatches(pathname, mod.reportsPath)) {
      const len = mod.reportsPath.length
      if (!best || len > best.len) best = { id: mod.id, len }
    }
    if (mod.settingsPath && pathMatches(pathname, mod.settingsPath)) {
      const len = mod.settingsPath.length
      if (!best || len > best.len) best = { id: mod.id, len }
    }
  }
  return best?.id ?? navModules[0]?.id ?? 'overview'
}

export function findGroupIdForPath(moduleId: string, pathname: string): string | null {
  const mod = navModules.find((m) => m.id === moduleId)
  if (!mod) return null
  let best: { id: string; len: number } | null = null
  for (const group of mod.groups) {
    for (const page of group.pages) {
      if (
        pageIsActive(pathname, page) ||
        (page.end &&
          page.to !== '/' &&
          pathname.startsWith(`${page.to}/`) &&
          !pathname.startsWith(`${page.to}/new`))
      ) {
        const len = page.to.length
        if (!best || len > best.len) best = { id: group.id, len }
      }
    }
  }
  return best?.id ?? null
}
