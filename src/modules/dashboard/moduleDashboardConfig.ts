import type { Permission } from '@/shared/rbac/permissions'
import type { LucideIcon } from 'lucide-react'
import {
  Calculator,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  Megaphone,
  Package,
  Settings2,
  ShoppingCart,
  UserCog,
  Users,
  Wrench,
} from 'lucide-react'

export type DatePreset =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'custom'

export type ChartType = 'bar' | 'line' | 'donut' | 'pie' | 'area'

export type WidgetId =
  | 'kpis'
  | 'chart'
  | 'alerts'
  | 'tasks'
  | 'table'
  | 'quickActions'
  | 'shortcuts'
  | 'reports'

export type ModuleDashboardDef = {
  id: string
  titleKey: string
  subtitle: string
  permission: Permission
  path: string
  reportsPath: string
  reportsModule?: string
  defaultWidgets: WidgetId[]
  kpiHints: string[]
  quickActions: Array<{ to: string; label: string; icon: LucideIcon }>
  shortcuts: Array<{ to: string; label: string }>
  alertLinks: Array<{ to: string; label: string }>
}

export const DATE_PRESETS: Array<{ id: DatePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'custom', label: 'Custom Range' },
]

export const CHART_TYPES: Array<{ id: ChartType; label: string }> = [
  { id: 'bar', label: 'Bar' },
  { id: 'line', label: 'Line' },
  { id: 'area', label: 'Area' },
  { id: 'donut', label: 'Donut' },
  { id: 'pie', label: 'Pie' },
]

export const WIDGET_LABELS: Record<WidgetId, string> = {
  kpis: 'KPI Cards',
  chart: 'Charts & Graphs',
  alerts: 'Alerts & Notifications',
  tasks: 'Tasks Requiring Attention',
  table: 'Tables & Lists',
  quickActions: 'Quick Actions',
  shortcuts: 'Shortcuts',
  reports: 'Reports',
}

export const moduleDashboards: Record<string, ModuleDashboardDef> = {
  overview: {
    id: 'overview',
    titleKey: 'nav.moduleOverview',
    subtitle: 'Workshop-wide KPIs, WIP status, and priority actions.',
    permission: 'dashboard:view',
    path: '/',
    reportsPath: '/reports',
    reportsModule: undefined,
    defaultWidgets: ['kpis', 'chart', 'alerts', 'tasks', 'table', 'quickActions', 'shortcuts', 'reports'],
    kpiHints: ['Active WIP', 'Avg complete', 'Customer waiting', 'Bookings today'],
    quickActions: [
      { to: '/repair-orders/new', label: 'New Repair Order', icon: Wrench },
      { to: '/bookings/new', label: 'New Booking', icon: CalendarDays },
      { to: '/customers/new', label: 'New Customer', icon: Users },
    ],
    shortcuts: [
      { to: '/job-board', label: 'Job Board' },
      { to: '/repair-orders', label: 'Repair Orders' },
      { to: '/reports', label: 'All Reports' },
    ],
    alertLinks: [
      { to: '/repair-orders?status=waiting_for_parts', label: 'Waiting for parts' },
      { to: '/repair-orders?status=waiting_for_approval', label: 'Waiting for approval' },
      { to: '/bookings', label: 'Today bookings' },
    ],
  },
  operations: {
    id: 'operations',
    titleKey: 'nav.moduleOperations',
    subtitle: 'Repair orders, intake, inspections, estimates, and floor execution.',
    permission: 'repair_orders:read',
    path: '/m/operations',
    reportsPath: '/m/operations/reports',
    reportsModule: 'operations',
    defaultWidgets: ['kpis', 'chart', 'alerts', 'tasks', 'table', 'quickActions', 'shortcuts', 'reports'],
    kpiHints: ['Open ROs', 'Waiting parts', 'Waiting approval', 'Ready for delivery'],
    quickActions: [
      { to: '/repair-orders/new', label: 'New RO', icon: ClipboardList },
      { to: '/inspections/new', label: 'New Inspection', icon: LayoutDashboard },
      { to: '/estimations/new', label: 'New Estimation', icon: Wrench },
      { to: '/bookings/new', label: 'New Booking', icon: CalendarDays },
    ],
    shortcuts: [
      { to: '/job-board', label: 'Job Board' },
      { to: '/technicians', label: 'Mechanics' },
      { to: '/customers', label: 'Customers' },
    ],
    alertLinks: [
      { to: '/repair-orders', label: 'Review open ROs' },
      { to: '/estimations', label: 'Pending estimations' },
      { to: '/inspections', label: 'Inspections queue' },
    ],
  },
  parts: {
    id: 'parts',
    titleKey: 'nav.moduleParts',
    subtitle: 'Inventory health, purchase orders, and supplier follow-ups.',
    permission: 'parts:read',
    path: '/m/parts',
    reportsPath: '/m/parts/reports',
    reportsModule: 'parts',
    defaultWidgets: ['kpis', 'chart', 'alerts', 'tasks', 'table', 'quickActions', 'shortcuts', 'reports'],
    kpiHints: ['Parts SKUs', 'Low stock', 'Open POs', 'Suppliers'],
    quickActions: [
      { to: '/parts/new', label: 'Add Part', icon: Package },
      { to: '/purchase-orders', label: 'Purchase Orders', icon: ShoppingCart },
      { to: '/suppliers', label: 'Suppliers', icon: Package },
    ],
    shortcuts: [
      { to: '/parts', label: 'Parts catalog' },
      { to: '/purchase-orders', label: 'PO list' },
      { to: '/suppliers', label: 'Suppliers' },
    ],
    alertLinks: [
      { to: '/parts', label: 'Check low stock' },
      { to: '/purchase-orders', label: 'Open purchase orders' },
    ],
  },
  accounting: {
    id: 'accounting',
    titleKey: 'nav.moduleAccounting',
    subtitle: 'Revenue, collections, outstanding balances, and invoice workflow.',
    permission: 'accounting:read',
    path: '/m/accounting',
    reportsPath: '/m/accounting/reports',
    reportsModule: 'accounting',
    defaultWidgets: ['kpis', 'chart', 'alerts', 'tasks', 'table', 'quickActions', 'shortcuts', 'reports'],
    kpiHints: ['Revenue', 'Collected', 'Outstanding', 'Invoices'],
    quickActions: [
      { to: '/accounting', label: 'Open invoicing', icon: Calculator },
      { to: '/repair-orders', label: 'Billable jobs', icon: ClipboardList },
    ],
    shortcuts: [
      { to: '/accounting', label: 'Invoices' },
      { to: '/m/accounting/reports', label: 'Accounting reports' },
    ],
    alertLinks: [
      { to: '/accounting', label: 'Outstanding invoices' },
      { to: '/repair-orders', label: 'Ready to invoice' },
    ],
  },
  hr: {
    id: 'hr',
    titleKey: 'nav.moduleHr',
    subtitle: 'Workforce snapshot, attendance signals, and HR follow-ups.',
    permission: 'hr:read',
    path: '/m/hr',
    reportsPath: '/m/hr/reports',
    reportsModule: 'hr',
    defaultWidgets: ['kpis', 'chart', 'alerts', 'tasks', 'table', 'quickActions', 'shortcuts', 'reports'],
    kpiHints: ['Employees', 'Active', 'On leave', 'Departments'],
    quickActions: [
      { to: '/hr', label: 'HR console', icon: UserCog },
      { to: '/technicians', label: 'Mechanics', icon: Wrench },
    ],
    shortcuts: [
      { to: '/hr', label: 'Employees' },
      { to: '/m/hr/reports', label: 'HR reports' },
    ],
    alertLinks: [
      { to: '/hr', label: 'Pending HR items' },
    ],
  },
  crm: {
    id: 'crm',
    titleKey: 'nav.moduleCrm',
    subtitle: 'Customer engagement, campaigns, and follow-up tasks.',
    permission: 'crm:read',
    path: '/m/crm',
    reportsPath: '/m/crm/reports',
    reportsModule: 'crm',
    defaultWidgets: ['kpis', 'chart', 'alerts', 'tasks', 'table', 'quickActions', 'shortcuts', 'reports'],
    kpiHints: ['Customers', 'Active', 'Campaigns', 'Follow-ups'],
    quickActions: [
      { to: '/crm', label: 'CRM console', icon: Megaphone },
      { to: '/customers', label: 'Customers', icon: Users },
    ],
    shortcuts: [
      { to: '/crm', label: 'CRM' },
      { to: '/customers', label: 'Customer list' },
      { to: '/m/crm/reports', label: 'CRM reports' },
    ],
    alertLinks: [
      { to: '/crm', label: 'Open CRM tasks' },
      { to: '/customers', label: 'Customer follow-ups' },
    ],
  },
  system: {
    id: 'system',
    titleKey: 'nav.moduleSystem',
    subtitle: 'Users, roles, security, branding, and platform controls.',
    permission: 'users:read',
    path: '/m/system',
    reportsPath: '/reports',
    reportsModule: undefined,
    defaultWidgets: ['kpis', 'alerts', 'tasks', 'quickActions', 'shortcuts', 'reports'],
    kpiHints: ['Staff users', 'Roles', 'Security', 'Workshops'],
    quickActions: [
      { to: '/users', label: 'Users', icon: Users },
      { to: '/roles', label: 'Roles', icon: Settings2 },
      { to: '/settings/security', label: 'Security', icon: Settings2 },
    ],
    shortcuts: [
      { to: '/settings/system', label: 'System settings' },
      { to: '/settings/audit', label: 'Audit log' },
      { to: '/admin', label: 'Workshops' },
    ],
    alertLinks: [
      { to: '/settings/security', label: 'Security settings' },
      { to: '/settings/audit', label: 'Recent audit events' },
    ],
  },
}

export function resolveDateRange(preset: DatePreset, customFrom?: string, customTo?: string) {
  const now = new Date()
  const startOfDay = (d: Date) => {
    const x = new Date(d)
    x.setHours(0, 0, 0, 0)
    return x
  }
  const endOfDay = (d: Date) => {
    const x = new Date(d)
    x.setHours(23, 59, 59, 999)
    return x
  }
  const iso = (d: Date) => d.toISOString().slice(0, 10)

  if (preset === 'custom') {
    return { from: customFrom || iso(now), to: customTo || iso(now) }
  }
  if (preset === 'today') {
    return { from: iso(startOfDay(now)), to: iso(endOfDay(now)) }
  }
  if (preset === 'yesterday') {
    const y = new Date(now)
    y.setDate(y.getDate() - 1)
    return { from: iso(startOfDay(y)), to: iso(endOfDay(y)) }
  }
  if (preset === 'this_week') {
    const d = startOfDay(now)
    const day = d.getDay() || 7
    d.setDate(d.getDate() - day + 1)
    return { from: iso(d), to: iso(endOfDay(now)) }
  }
  if (preset === 'this_month') {
    const d = new Date(now.getFullYear(), now.getMonth(), 1)
    return { from: iso(d), to: iso(endOfDay(now)) }
  }
  const firstPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const lastPrev = new Date(now.getFullYear(), now.getMonth(), 0)
  return { from: iso(firstPrev), to: iso(endOfDay(lastPrev)) }
}
