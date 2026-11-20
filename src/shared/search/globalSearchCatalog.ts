import type { LucideIcon } from 'lucide-react'
import {
  Calculator,
  CalendarDays,
  Car,
  ClipboardList,
  FileSearch,
  FileSignature,
  HardHat,
  Kanban,
  Megaphone,
  Package,
  ShoppingCart,
  Truck,
  UserCog,
  Users,
} from 'lucide-react'
import { navModules } from '@/layouts/navModules'

export type NavSearchItem = {
  id: string
  group: 'Modules' | 'Pages' | 'Actions'
  titleKey?: string
  title: string
  subtitle: string
  to: string
  icon: LucideIcon
  keywords: string[]
}

const ACTIONS: NavSearchItem[] = [
  {
    id: 'act-customer',
    group: 'Actions',
    title: 'New customer',
    subtitle: 'Customers · Create',
    to: '/customers/new',
    icon: Users,
    keywords: ['create', 'add', 'customer', 'crud', 'new'],
  },
  {
    id: 'act-vehicle',
    group: 'Actions',
    title: 'New vehicle',
    subtitle: 'Vehicles · Create',
    to: '/vehicles/new',
    icon: Car,
    keywords: ['create', 'add', 'vehicle', 'plate', 'chassis', 'new'],
  },
  {
    id: 'act-booking',
    group: 'Actions',
    title: 'New booking',
    subtitle: 'Bookings · Create',
    to: '/bookings/new',
    icon: CalendarDays,
    keywords: ['create', 'add', 'booking', 'appointment', 'new'],
  },
  {
    id: 'act-ro',
    group: 'Actions',
    title: 'New repair order',
    subtitle: 'Operations · Create',
    to: '/repair-orders/new',
    icon: ClipboardList,
    keywords: ['create', 'add', 'repair', 'ro', 'job card', 'new'],
  },
  {
    id: 'act-estimation',
    group: 'Actions',
    title: 'New estimation',
    subtitle: 'Estimations · Create',
    to: '/estimations/new',
    icon: FileSignature,
    keywords: ['create', 'add', 'estimate', 'quotation', 'new'],
  },
  {
    id: 'act-inspection',
    group: 'Actions',
    title: 'New inspection',
    subtitle: 'Inspections · Create',
    to: '/inspections/new',
    icon: FileSearch,
    keywords: ['create', 'add', 'inspection', 'checklist', 'new'],
  },
  {
    id: 'act-part',
    group: 'Actions',
    title: 'Add part',
    subtitle: 'Parts · Create',
    to: '/parts/new',
    icon: Package,
    keywords: ['create', 'add', 'part', 'sku', 'inventory', 'new'],
  },
  {
    id: 'act-technician',
    group: 'Actions',
    title: 'New mechanic',
    subtitle: 'Technicians · Create',
    to: '/technicians/new',
    icon: HardHat,
    keywords: ['create', 'add', 'technician', 'mechanic', 'new'],
  },
  {
    id: 'page-job-board',
    group: 'Pages',
    title: 'Job board',
    subtitle: 'Operations · WIP board',
    to: '/job-board',
    icon: Kanban,
    keywords: ['job', 'board', 'kanban', 'wip', 'floor'],
  },
  {
    id: 'page-po',
    group: 'Pages',
    title: 'Purchase orders',
    subtitle: 'Parts & Purchasing',
    to: '/purchase-orders',
    icon: ShoppingCart,
    keywords: ['po', 'purchase', 'order', 'buying'],
  },
  {
    id: 'page-suppliers',
    group: 'Pages',
    title: 'Suppliers',
    subtitle: 'Parts & Purchasing',
    to: '/suppliers',
    icon: Truck,
    keywords: ['supplier', 'vendor'],
  },
  {
    id: 'page-invoicing',
    group: 'Pages',
    title: 'Invoicing',
    subtitle: 'Accounting · CRUD',
    to: '/accounting',
    icon: Calculator,
    keywords: ['invoice', 'payment', 'billing', 'accounting'],
  },
  {
    id: 'page-crm',
    group: 'Pages',
    title: 'CRM console',
    subtitle: 'CRM & Marketing',
    to: '/crm',
    icon: Megaphone,
    keywords: ['crm', 'lead', 'campaign', 'marketing'],
  },
  {
    id: 'page-hr',
    group: 'Pages',
    title: 'HR console',
    subtitle: 'Human Resources',
    to: '/hr',
    icon: UserCog,
    keywords: ['hr', 'employee', 'leave', 'attendance'],
  },
]

export function getNavSearchIndex(): NavSearchItem[] {
  const items: NavSearchItem[] = []

  for (const mod of navModules) {
    items.push({
      id: `module-${mod.id}`,
      group: 'Modules',
      titleKey: mod.labelKey,
      title: mod.id,
      subtitle: 'Main module dashboard',
      to: mod.dashboardPath,
      icon: mod.icon,
      keywords: [mod.id, 'module', 'dashboard'],
    })

    for (const group of mod.groups) {
      for (const page of group.pages) {
        items.push({
          id: `nav-${mod.id}-${page.to}`,
          group: 'Pages',
          titleKey: page.labelKey,
          title: page.labelKey,
          subtitle: `${mod.id} · ${group.id}`,
          to: page.to,
          icon: page.icon,
          keywords: [mod.id, group.id, page.to.replace(/\//g, ' '), page.labelKey],
        })
      }
    }
  }

  items.push(...ACTIONS)

  const seen = new Set<string>()
  return items.filter((item) => {
    if (seen.has(item.to)) return false
    seen.add(item.to)
    return true
  })
}

export function scoreMatch(query: string, fields: string[]): number {
  const q = query.trim().toLowerCase()
  if (!q) return 0
  const hay = fields.filter(Boolean).join(' ').toLowerCase()
  if (!hay) return 0
  if (hay === q) return 100
  if (hay.startsWith(q)) return 92
  if (hay.includes(q)) return 75
  const tokens = q.split(/\s+/).filter(Boolean)
  const hit = tokens.filter((tok) => hay.includes(tok)).length
  if (!hit) return 0
  return Math.round((hit / tokens.length) * 58)
}
