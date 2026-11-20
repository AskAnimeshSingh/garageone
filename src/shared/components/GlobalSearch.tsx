import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Calculator,
  CalendarDays,
  Car,
  ClipboardList,
  FileSignature,
  HardHat,
  LoaderCircle,
  Megaphone,
  Package,
  Search,
  ShoppingCart,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/shared/utils/cn'
import { fullName } from '@/shared/utils/format'
import {
  listBookings,
  listCustomers,
  listEstimations,
  listRepairOrders,
  listTechnicians,
  listVehicles,
} from '@/shared/api/workshopApi'
import {
  listEmployees,
  listInvoices,
  listLeads,
  listParts,
  listPurchaseOrders,
  listStaffUsers,
  listSuppliers,
} from '@/shared/api/adminApi'
import {
  getNavSearchIndex,
  scoreMatch,
  type NavSearchItem,
} from '@/shared/search/globalSearchCatalog'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'

type Hit = {
  id: string
  group: string
  title: string
  subtitle?: string
  to: string
  icon: LucideIcon
  score: number
}

const GROUP_ORDER = [
  'Modules',
  'Pages',
  'Actions',
  'Customers',
  'Vehicles',
  'Repair orders',
  'Bookings',
  'Estimations',
  'Parts',
  'Purchase orders',
  'Suppliers',
  'Invoices',
  'Employees',
  'Mechanics',
  'CRM leads',
  'Users',
]

function useDebounced(value: string, ms = 200) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(t)
  }, [value, ms])
  return v
}

export function GlobalSearch() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const debounced = useDebounced(query, 180)
  const workshopScope = useWorkshopScope()

  const enabled = open && debounced.trim().length >= 1

  const results = useQueries({
    queries: [
      {
        queryKey: ['global-search', 'customers', workshopScope, debounced],
        queryFn: () => listCustomers(debounced.trim()),
        enabled,
        staleTime: 30_000,
      },
      {
        queryKey: ['global-search', 'vehicles', workshopScope],
        queryFn: () => listVehicles(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['global-search', 'ros', workshopScope, debounced],
        queryFn: () => listRepairOrders(debounced.trim()),
        enabled,
        staleTime: 30_000,
      },
      {
        queryKey: ['global-search', 'bookings', workshopScope],
        queryFn: () => listBookings(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['global-search', 'estimations', workshopScope],
        queryFn: () => listEstimations(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['global-search', 'parts', workshopScope],
        queryFn: () => listParts(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['global-search', 'pos', workshopScope],
        queryFn: () => listPurchaseOrders(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['global-search', 'suppliers', workshopScope],
        queryFn: () => listSuppliers(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['global-search', 'invoices', workshopScope],
        queryFn: () => listInvoices(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['global-search', 'employees', workshopScope],
        queryFn: () => listEmployees(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['global-search', 'technicians', workshopScope],
        queryFn: () => listTechnicians(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['global-search', 'leads', workshopScope],
        queryFn: () => listLeads(),
        enabled,
        staleTime: 60_000,
      },
      {
        queryKey: ['global-search', 'staff', workshopScope],
        queryFn: () => listStaffUsers(),
        enabled,
        staleTime: 60_000,
      },
    ],
  })

  const loading = enabled && results.some((r) => r.isFetching)

  const navIndex = useMemo(() => getNavSearchIndex(), [])

  const hits = useMemo(() => {
    const q = debounced.trim()
    if (!q) return [] as Hit[]

    const out: Hit[] = []

    const pushNav = (item: NavSearchItem) => {
      const title = item.titleKey ? t(item.titleKey) : item.title
      const score = scoreMatch(q, [title, item.subtitle, item.to, ...item.keywords])
      if (score <= 0) return
      out.push({
        id: item.id,
        group: item.group,
        title,
        subtitle: item.subtitle,
        to: item.to,
        icon: item.icon,
        score,
      })
    }
    navIndex.forEach(pushNav)

    const [
      customers,
      vehicles,
      ros,
      bookings,
      estimations,
      parts,
      pos,
      suppliers,
      invoices,
      employees,
      technicians,
      leads,
      staff,
    ] = results.map((r) => r.data ?? [])

    for (const c of customers as any[]) {
      const name = fullName(c.firstName ?? '', c.secondName ?? '') || c.name || ''
      const score = scoreMatch(q, [
        name,
        c.mobile,
        c.email,
        c.customerNumber,
        c.companyName,
      ])
      if (score <= 0) continue
      out.push({
        id: `customer-${c.id}`,
        group: 'Customers',
        title: name || c.customerNumber || 'Customer',
        subtitle: [c.customerNumber, c.mobile, c.email].filter(Boolean).join(' · '),
        to: `/customers/${c.id}`,
        icon: Users,
        score,
      })
    }

    for (const v of vehicles as any[]) {
      const score = scoreMatch(q, [
        v.plateNumber,
        v.chassis,
        v.make,
        v.model,
        v.year ? String(v.year) : '',
      ])
      if (score <= 0) continue
      out.push({
        id: `vehicle-${v.id}`,
        group: 'Vehicles',
        title: v.plateNumber || v.chassis || 'Vehicle',
        subtitle: [v.make, v.model, v.year, v.chassis].filter(Boolean).join(' · '),
        to: `/vehicles/${v.id}`,
        icon: Car,
        score,
      })
    }

    for (const ro of ros as any[]) {
      const score = scoreMatch(q, [ro.roNumber, ro.status, ro.paymentType])
      if (score <= 0) continue
      out.push({
        id: `ro-${ro.id}`,
        group: 'Repair orders',
        title: ro.roNumber,
        subtitle: `${String(ro.status || '').replace(/_/g, ' ')} · ${ro.percentComplete ?? 0}%`,
        to: `/repair-orders/${ro.id}`,
        icon: ClipboardList,
        score,
      })
    }

    for (const b of bookings as any[]) {
      const score = scoreMatch(q, [b.bookingNumber, b.status, b.serviceType])
      if (score <= 0) continue
      out.push({
        id: `booking-${b.id}`,
        group: 'Bookings',
        title: b.bookingNumber || 'Booking',
        subtitle: `${b.status || ''} · ${b.serviceType || ''}`.trim(),
        to: `/bookings/${b.id}`,
        icon: CalendarDays,
        score,
      })
    }

    for (const e of estimations as any[]) {
      const score = scoreMatch(q, [e.estimationNumber, e.status])
      if (score <= 0) continue
      out.push({
        id: `est-${e.id}`,
        group: 'Estimations',
        title: e.estimationNumber || 'Estimation',
        subtitle: e.status || '',
        to: `/estimations/${e.id}`,
        icon: FileSignature,
        score,
      })
    }

    for (const p of parts as any[]) {
      const score = scoreMatch(q, [p.partNumber, p.name, p.partName, p.barcode])
      if (score <= 0) continue
      out.push({
        id: `part-${p.id}`,
        group: 'Parts',
        title: p.partNumber || p.name || p.partName || 'Part',
        subtitle: p.name || p.partName || '',
        to: `/parts/${p.id}/edit`,
        icon: Package,
        score,
      })
    }

    for (const po of pos as any[]) {
      const score = scoreMatch(q, [po.poNumber, po.status])
      if (score <= 0) continue
      out.push({
        id: `po-${po.id}`,
        group: 'Purchase orders',
        title: po.poNumber || 'PO',
        subtitle: po.status || '',
        to: '/purchase-orders',
        icon: ShoppingCart,
        score,
      })
    }

    for (const s of suppliers as any[]) {
      const score = scoreMatch(q, [s.name, s.email, s.phone, s.contactName])
      if (score <= 0) continue
      out.push({
        id: `supplier-${s.id}`,
        group: 'Suppliers',
        title: s.name || 'Supplier',
        subtitle: [s.contactName, s.phone, s.email].filter(Boolean).join(' · '),
        to: '/suppliers',
        icon: Truck,
        score,
      })
    }

    for (const inv of invoices as any[]) {
      const score = scoreMatch(q, [inv.invoiceNumber, inv.status])
      if (score <= 0) continue
      out.push({
        id: `invoice-${inv.id}`,
        group: 'Invoices',
        title: inv.invoiceNumber || 'Invoice',
        subtitle: inv.status || '',
        to: '/accounting',
        icon: Calculator,
        score,
      })
    }

    for (const emp of employees as any[]) {
      const score = scoreMatch(q, [
        emp.name,
        emp.employeeNumber,
        emp.department,
        emp.email,
        emp.phone,
      ])
      if (score <= 0) continue
      out.push({
        id: `emp-${emp.id}`,
        group: 'Employees',
        title: emp.name || emp.employeeNumber || 'Employee',
        subtitle: [emp.department, emp.employeeNumber].filter(Boolean).join(' · '),
        to: `/hr/employees/${emp.id}`,
        icon: UserCog,
        score,
      })
    }

    for (const tech of technicians as any[]) {
      const score = scoreMatch(q, [tech.name, tech.specialty, tech.phone, tech.email])
      if (score <= 0) continue
      out.push({
        id: `tech-${tech.id}`,
        group: 'Mechanics',
        title: tech.name || 'Mechanic',
        subtitle: tech.specialty || tech.status || '',
        to: `/technicians/${tech.id}`,
        icon: HardHat,
        score,
      })
    }

    for (const lead of leads as any[]) {
      const score = scoreMatch(q, [lead.name, lead.title, lead.stage, lead.channel, lead.phone, lead.email])
      if (score <= 0) continue
      out.push({
        id: `lead-${lead.id}`,
        group: 'CRM leads',
        title: lead.name || lead.title || 'Lead',
        subtitle: [lead.stage, lead.channel].filter(Boolean).join(' · '),
        to: '/crm',
        icon: Megaphone,
        score,
      })
    }

    for (const u of staff as any[]) {
      const score = scoreMatch(q, [u.name, u.email, u.role])
      if (score <= 0) continue
      out.push({
        id: `user-${u.id}`,
        group: 'Users',
        title: u.name || u.email || 'User',
        subtitle: [u.email, u.role].filter(Boolean).join(' · '),
        to: '/users',
        icon: Users,
        score,
      })
    }

    out.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    return out.slice(0, 40)
  }, [debounced, navIndex, results, t])

  const flat = hits
  const grouped = useMemo(() => {
    const map = new Map<string, Hit[]>()
    for (const hit of flat) {
      const list = map.get(hit.group) ?? []
      list.push(hit)
      map.set(hit.group, list)
    }
    return GROUP_ORDER.filter((g) => map.has(g)).map((g) => [g, map.get(g)!] as const)
  }, [flat])

  useEffect(() => {
    setActiveIdx(0)
  }, [debounced, flat.length])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(true)
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const go = (hit: Hit) => {
    setOpen(false)
    setQuery('')
    navigate(hit.to)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open) setOpen(true)
    if (e.key === 'Escape') {
      setOpen(false)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx((i) => Math.min(i + 1, Math.max(flat.length - 1, 0)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const hit = flat[activeIdx]
      if (hit) go(hit)
    }
  }

  return (
    <div className="relative min-w-0 flex-1" ref={rootRef}>
      <Search className="pointer-events-none absolute top-1/2 left-3 z-10 h-4 w-4 -translate-y-1/2 text-steel-400" />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={t('header.searchPlaceholder')}
        className="h-10 w-full rounded-md border border-steel-200 bg-steel-50 pr-14 pl-9 text-sm outline-none focus:border-[var(--app-button)] focus:bg-white focus:ring-1 focus:ring-[var(--app-button)]"
        aria-autocomplete="list"
        aria-expanded={open}
      />
      <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-steel-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-steel-400">
        Ctrl K
      </span>

      {open && (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-50 max-h-[min(420px,70vh)] overflow-auto rounded-lg border border-steel-200 bg-white shadow-xl">
          {!query.trim() && (
            <div className="px-3 py-3 text-sm text-steel-500">
              Search modules, pages, actions, customers, vehicles, ROs, parts, invoices, HR, CRM…
            </div>
          )}

          {query.trim() && flat.length === 0 && !loading && (
            <div className="px-3 py-4 text-sm text-steel-500">
              No matches for “{query.trim()}”.
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2 border-b border-steel-100 px-3 py-2 text-xs text-steel-500">
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              Searching across modules…
            </div>
          )}

          {grouped.map(([group, items]) => (
            <div key={group} className="border-b border-steel-100 last:border-b-0">
              <p className="sticky top-0 bg-steel-50 px-3 py-1.5 text-[10px] font-semibold tracking-[0.14em] text-steel-500 uppercase">
                {group}
              </p>
              <ul>
                {items.map((hit) => {
                  const idx = flat.findIndex((h) => h.id === hit.id)
                  const Icon = hit.icon
                  return (
                    <li key={hit.id}>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => go(hit)}
                        className={cn(
                          'flex w-full items-start gap-3 px-3 py-2 text-left transition',
                          idx === activeIdx ? 'bg-steel-100' : 'hover:bg-steel-50',
                        )}
                      >
                        <span className="mt-0.5 rounded-md bg-white p-1.5 text-steel-600 ring-1 ring-steel-200">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-steel-900">
                            {hit.title}
                          </span>
                          {hit.subtitle ? (
                            <span className="block truncate text-xs text-steel-500">
                              {hit.subtitle}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
