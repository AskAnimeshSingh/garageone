import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  LayoutDashboard,
  Settings2,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { cn } from '@/shared/utils/cn'
import { useAuthStore } from '@/shared/stores/authStore'
import { useWorkshopStore } from '@/shared/stores/workshopStore'
import { getDashboardStats, listRepairOrders } from '@/shared/api/workshopApi'
import {
  getAccountingSummary,
  listCampaigns,
  listEmployees,
  listInvoices,
  listLeads,
  listParts,
  listPurchaseOrders,
  listStaffUsers,
  listSuppliers,
} from '@/shared/api/adminApi'
import { formatCurrency } from '@/shared/utils/format'
import { JOB_STATUS_LABELS } from '@/shared/types'
import {
  CHART_TYPES,
  DATE_PRESETS,
  WIDGET_LABELS,
  moduleDashboards,
  resolveDateRange,
  type WidgetId,
} from '@/modules/dashboard/moduleDashboardConfig'
import { useModuleDashboardPrefs } from '@/modules/dashboard/useModuleDashboardPrefs'

const PIE_COLORS = ['#3a607b', '#487794', '#6594b0', '#9bbacd', '#d97706', '#16a34a']

export function ModuleDashboardPage({ moduleId: moduleIdProp }: { moduleId?: string }) {
  const { moduleId: routeModuleId } = useParams()
  const moduleId = moduleIdProp || routeModuleId || 'overview'
  const def = moduleDashboards[moduleId] ?? moduleDashboards.overview
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const workshopScope = useWorkshopStore((s) => s.selectedWorkshopId)
  const setSelectedWorkshopId = useWorkshopStore((s) => s.setSelectedWorkshopId)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const {
    prefs,
    toggleWidget,
    moveWidget,
    setWidgetSize,
    setChartType,
    setDatePreset,
    setCustomRange,
    setEmployeeId,
    setDepartment,
    restoreDefaults,
  } = useModuleDashboardPrefs(def.id)
  const [customizeOpen, setCustomizeOpen] = useState(false)

  const range = resolveDateRange(prefs.datePreset, prefs.customFrom, prefs.customTo)

  const dashQ = useQuery({
    queryKey: ['dashboard', workshopScope, range.from, range.to],
    queryFn: () => getDashboardStats({ from: range.from, to: range.to }),
    enabled: def.id === 'overview' || def.id === 'operations',
  })
  const rosQ = useQuery({
    queryKey: ['repair-orders', workshopScope],
    queryFn: () => listRepairOrders(''),
    enabled: def.id === 'overview' || def.id === 'operations' || def.id === 'accounting',
  })
  const partsQ = useQuery({
    queryKey: ['parts', workshopScope],
    queryFn: listParts,
    enabled: def.id === 'parts',
  })
  const poQ = useQuery({
    queryKey: ['purchase-orders', workshopScope],
    queryFn: listPurchaseOrders,
    enabled: def.id === 'parts',
  })
  const suppliersQ = useQuery({
    queryKey: ['suppliers', workshopScope],
    queryFn: listSuppliers,
    enabled: def.id === 'parts',
  })
  const accountingQ = useQuery({
    queryKey: ['accounting-summary', workshopScope],
    queryFn: getAccountingSummary,
    enabled: def.id === 'accounting',
  })
  const invoicesQ = useQuery({
    queryKey: ['invoices', workshopScope],
    queryFn: listInvoices,
    enabled: def.id === 'accounting',
  })
  const employeesQ = useQuery({
    queryKey: ['employees', workshopScope],
    queryFn: listEmployees,
    enabled: def.id === 'hr' || def.id === 'operations' || def.id === 'overview',
  })
  const leadsQ = useQuery({
    queryKey: ['leads', workshopScope],
    queryFn: listLeads,
    enabled: def.id === 'crm',
  })
  const campaignsQ = useQuery({
    queryKey: ['campaigns', workshopScope],
    queryFn: listCampaigns,
    enabled: def.id === 'crm',
  })
  const staffQ = useQuery({
    queryKey: ['staff-users', workshopScope],
    queryFn: listStaffUsers,
    enabled: def.id === 'system',
  })

  const departments = useMemo(() => {
    const set = new Set<string>()
    for (const e of employeesQ.data ?? []) {
      if (e.department) set.add(String(e.department))
    }
    return [...set].sort()
  }, [employeesQ.data])

  const model = useMemo(() => {
    const inRange = (iso?: string | null) => {
      if (!iso) return true
      const d = String(iso).slice(0, 10)
      return d >= range.from && d <= range.to
    }
    const ros = (rosQ.data ?? []).filter((r: any) => inRange(r.createdAt || r.openedAt))
    const invoices = (invoicesQ.data ?? []).filter((i: any) => inRange(i.createdAt || i.invoiceDate))
    const leads = (leadsQ.data ?? []).filter((l: any) => inRange(l.createdAt))
    const campaigns = (campaignsQ.data ?? []).filter((c: any) => inRange(c.createdAt || c.startDate))
    const pos = (poQ.data ?? []).filter((p: any) => inRange(p.createdAt || p.orderDate))
    let employees = employeesQ.data ?? []
    if (prefs.department) {
      employees = employees.filter((e: any) => e.department === prefs.department)
    }
    if (prefs.employeeId) {
      employees = employees.filter((e: any) => e.id === prefs.employeeId)
    }
    const filteredRos =
      prefs.employeeId || prefs.department
        ? ros.filter((r: any) => {
            if (prefs.employeeId && r.advisorId && r.advisorId === prefs.employeeId) return true
            if (prefs.employeeId && Array.isArray(r.technicianIds)) {
              return r.technicianIds.includes(prefs.employeeId)
            }
            if (prefs.department) return true
            return !prefs.employeeId
          })
        : ros

    return buildModel(def.id, {
      dash: dashQ.data,
      ros: filteredRos,
      parts: partsQ.data,
      pos,
      suppliers: suppliersQ.data,
      accounting: accountingQ.data,
      invoices,
      employees,
      leads,
      campaigns,
      staff: staffQ.data,
    })
  }, [
    def.id,
    range.from,
    range.to,
    prefs.employeeId,
    prefs.department,
    dashQ.data,
    rosQ.data,
    partsQ.data,
    poQ.data,
    suppliersQ.data,
    accountingQ.data,
    invoicesQ.data,
    employeesQ.data,
    leadsQ.data,
    campaignsQ.data,
    staffQ.data,
  ])

  const show = (id: WidgetId) => prefs.widgets.includes(id)
  const widgetClass = (id: WidgetId) => {
    const size = prefs.sizes?.[id] || 'md'
    if (size === 'lg') return 'xl:col-span-2'
    if (size === 'sm') return 'max-w-xl'
    return ''
  }

  const onChartDrill = (name: string) => {
    const n = name.toLowerCase()
    if (n.includes('part') || n.includes('sku') || n.includes('stock') || n.includes('supplier')) {
      navigate(n.includes('supplier') ? '/suppliers' : n.includes('po') ? '/purchase-orders' : '/parts')
      return
    }
    if (n.includes('invoice') || n.includes('revenue') || n.includes('collected') || n.includes('outstanding')) {
      navigate('/accounting')
      return
    }
    if (n.includes('lead') || n.includes('campaign') || n.includes('won') || n.includes('open')) {
      navigate('/crm')
      return
    }
    if (n.includes('employee') || n.includes('active') || n.includes('inactive')) {
      navigate('/hr')
      return
    }
    navigate('/repair-orders')
  }

  return (
    <div className="min-w-0 space-y-4">
      <PageHeader
        title={`${t(def.titleKey)} dashboard`}
        subtitle={def.subtitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCustomizeOpen((v) => !v)}>
              <Settings2 className="h-4 w-4" />
              Customize
            </Button>
            <Button variant="secondary" size="sm" onClick={restoreDefaults}>
              Restore default
            </Button>
            <Link
              to={def.reportsPath}
              className="inline-flex items-center gap-2 rounded-md border border-steel-200 bg-white px-3 py-2 text-sm text-steel-800 hover:bg-steel-50"
            >
              <BarChart3 className="h-4 w-4" />
              Reports
            </Link>
          </div>
        }
      />

      <Card title="Dashboard filters">
        <div className="flex flex-wrap items-center gap-2">
          {DATE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setDatePreset(p.id)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition',
                prefs.datePreset === p.id
                  ? 'bg-steel-900 text-white'
                  : 'bg-steel-100 text-steel-700 hover:bg-steel-200',
              )}
            >
              {p.label}
            </button>
          ))}
          <span className="mx-1 hidden h-5 w-px bg-steel-200 sm:inline-block" />
          <span className="rounded-md bg-steel-50 px-3 py-1.5 text-xs text-steel-600">
            Scope:{' '}
            <strong className="text-steel-900">
              {user?.canSwitchWorkshops
                ? workshopScope === 'all'
                  ? 'All workshops'
                  : user.workshops?.find((w) => w.id === workshopScope)?.name ||
                    user.branchName
                : user?.branchName || 'Authorized branch'}
            </strong>
          </span>
          <span className="rounded-md bg-steel-50 px-3 py-1.5 text-xs text-steel-600">
            Range: {range.from} → {range.to}
          </span>
          <select
            className="rounded-md border border-steel-200 bg-white px-2 py-1.5 text-xs text-steel-800"
            value={prefs.department}
            onChange={(e) => setDepartment(e.target.value)}
            aria-label="Department filter"
          >
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            className="rounded-md border border-steel-200 bg-white px-2 py-1.5 text-xs text-steel-800"
            value={prefs.employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            aria-label="Employee filter"
          >
            <option value="">All employees</option>
            {(employeesQ.data ?? []).map((e: any) => (
              <option key={e.id} value={e.id}>
                {e.name || e.employeeNumber || e.id}
              </option>
            ))}
          </select>
        </div>
        {prefs.datePreset === 'custom' && (
          <div className="mt-3 grid max-w-md gap-2 sm:grid-cols-2">
            <Input
              type="date"
              label="From"
              value={prefs.customFrom}
              onChange={(e) => setCustomRange(e.target.value, prefs.customTo || e.target.value)}
            />
            <Input
              type="date"
              label="To"
              value={prefs.customTo}
              onChange={(e) => setCustomRange(prefs.customFrom || e.target.value, e.target.value)}
            />
          </div>
        )}
      </Card>

      {customizeOpen && (
        <Card title="Customize widgets & chart">
          <div className="mb-3 space-y-2">
            {prefs.widgets.map((id) => (
              <div
                key={id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-steel-100 bg-steel-50 px-2 py-1.5"
              >
                <span className="min-w-0 flex-1 text-xs font-medium text-steel-800">
                  {WIDGET_LABELS[id]}
                </span>
                <Button size="sm" variant="secondary" type="button" onClick={() => moveWidget(id, -1)}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="secondary" type="button" onClick={() => moveWidget(id, 1)}>
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setWidgetSize(id, sz)}
                    className={cn(
                      'rounded px-2 py-0.5 text-[10px] font-semibold uppercase',
                      (prefs.sizes?.[id] || 'md') === sz
                        ? 'bg-steel-900 text-white'
                        : 'bg-white text-steel-600',
                    )}
                  >
                    {sz}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => toggleWidget(id)}
                  className="text-xs text-danger-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {(Object.keys(WIDGET_LABELS) as WidgetId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => toggleWidget(id)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium',
                  show(id) ? 'bg-steel-900 text-white' : 'bg-steel-100 text-steel-600',
                )}
              >
                {WIDGET_LABELS[id]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {CHART_TYPES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setChartType(c.id)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium',
                  prefs.chartType === c.id
                    ? 'bg-steel-700 text-white'
                    : 'bg-steel-100 text-steel-600',
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-steel-500">
            Preferences are saved for this module and restored automatically next visit.
          </p>
        </Card>
      )}

      {show('kpis') && (
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {model.kpis.map((k) => (
            <Link
              key={k.label}
              to={k.to || def.path}
              className="rounded-lg border border-steel-200 bg-white p-4 no-underline transition hover:border-steel-300"
            >
              <p className="text-sm text-steel-500">{k.label}</p>
              <p className="mt-2 text-3xl font-semibold tracking-tight text-steel-950">{k.value}</p>
              <p className="mt-1 text-xs text-steel-500">{k.hint}</p>
            </Link>
          ))}
        </div>
      )}

      {def.id === 'overview' &&
        workshopScope === 'all' &&
        (dashQ.data?.byBranch?.length ?? 0) > 0 && (
          <Card title="Workshop-wise monitoring">
            <div className="grid min-w-0 gap-3 md:grid-cols-2">
              {dashQ.data!.byBranch!.map((b) => (
                <button
                  key={b.branchId}
                  type="button"
                  onClick={() => {
                    setSelectedWorkshopId(b.branchId)
                    void queryClient.invalidateQueries()
                  }}
                  className="rounded-lg border border-steel-200 bg-steel-50/60 p-4 text-start transition hover:border-steel-300 hover:bg-white"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-steel-900">{b.branchName}</p>
                      <p className="text-xs text-steel-500">
                        {[b.code, b.city].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-steel-600">Open →</span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                    <div>
                      <p className="text-xs text-steel-500">Active WIP</p>
                      <p className="font-semibold text-steel-900">{b.activeCount}</p>
                    </div>
                    <div>
                      <p className="text-xs text-steel-500">Waiting</p>
                      <p className="font-semibold text-steel-900">{b.waitingCustomers}</p>
                    </div>
                    <div>
                      <p className="text-xs text-steel-500">Bookings today</p>
                      <p className="font-semibold text-steel-900">{b.bookingsToday}</p>
                    </div>
                    <div>
                      <p className="text-xs text-steel-500">Avg complete</p>
                      <p className="font-semibold text-steel-900">{b.avgComplete}%</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </Card>
        )}

      <div className="grid min-w-0 gap-4 xl:grid-cols-3">
        {show('chart') && (
          <Card
            title="Charts & graphs"
            className={cn('min-w-0 xl:col-span-2', widgetClass('chart'))}
            action={
              <span className="text-xs text-steel-500 capitalize">
                {prefs.chartType} · click to drill down
              </span>
            }
          >
            <div className="h-64 min-w-0">
              <ModuleChart type={prefs.chartType} data={model.chart} onDrill={onChartDrill} />
            </div>
          </Card>
        )}

        {show('alerts') && (
          <Card title="Alerts & notifications">
            <ul className="space-y-2">
              {model.alerts.length === 0 && (
                <li className="text-sm text-steel-500">No alerts for this filter.</li>
              )}
              {model.alerts.map((a) => (
                <li key={a.label}>
                  <Link
                    to={a.to}
                    className="flex items-start gap-2 rounded-md border border-steel-100 bg-steel-50 px-3 py-2 text-sm text-steel-800 hover:bg-steel-100"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>{a.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {show('tasks') && (
          <Card title="Tasks requiring attention">
            <ul className="divide-y divide-steel-100">
              {model.tasks.length === 0 && (
                <li className="py-2 text-sm text-steel-500">Nothing pending.</li>
              )}
              {model.tasks.map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-steel-900">{task.title}</p>
                    <p className="truncate text-xs text-steel-500">{task.meta}</p>
                  </div>
                  <Link to={task.to} className="shrink-0 text-xs font-medium text-steel-700 hover:underline">
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {show('table') && (
          <Card title="Tables & lists">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs text-steel-500">
                  <tr>
                    {model.table.columns.map((c) => (
                      <th key={c} className="px-2 py-2 font-medium">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {model.table.rows.map((row, i) => (
                    <tr key={i} className="border-t border-steel-100">
                      {row.map((cell, j) => (
                        <td key={j} className="px-2 py-2 text-steel-800">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {show('quickActions') && (
          <Card title="Quick actions">
            <div className="flex flex-wrap gap-2">
              {def.quickActions.map((a) => (
                <Link
                  key={a.to + a.label}
                  to={a.to}
                  className="inline-flex items-center gap-2 rounded-md border border-steel-200 bg-white px-3 py-2 text-sm text-steel-800 hover:bg-steel-50"
                >
                  <a.icon className="h-3.5 w-3.5" />
                  {a.label}
                </Link>
              ))}
            </div>
          </Card>
        )}

        {show('shortcuts') && (
          <Card title="Shortcuts">
            <div className="flex flex-wrap gap-2">
              {def.shortcuts.map((s) => (
                <Link
                  key={s.to}
                  to={s.to}
                  className="inline-flex items-center gap-2 rounded-md bg-steel-100 px-3 py-2 text-sm text-steel-800 hover:bg-steel-200"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {s.label}
                </Link>
              ))}
            </div>
          </Card>
        )}
      </div>

      {show('reports') && (
        <Card title="Reports">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-steel-600">
              Open module reports with the current date context ({range.from} → {range.to}).
            </p>
            <Link
              to={def.reportsPath}
              className="inline-flex items-center gap-2 rounded-md bg-steel-900 px-3 py-2 text-sm font-medium text-white hover:bg-steel-800"
            >
              <LayoutDashboard className="h-4 w-4" />
              Open {t(def.titleKey)} reports
            </Link>
          </div>
        </Card>
      )}
    </div>
  )
}

function ModuleChart({
  type,
  data,
  onDrill,
}: {
  type: string
  data: Array<{ name: string; value: number }>
  onDrill?: (name: string) => void
}) {
  if (!data.length) {
    return <p className="text-sm text-steel-500">No chart data yet.</p>
  }
  const handle = (name: string) => onDrill?.(name)
  if (type === 'line') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} onClick={(s: any) => s?.activeLabel && handle(String(s.activeLabel))}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e6eef3" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
          <Tooltip />
          <Line type="monotone" dataKey="value" stroke="#3a607b" strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    )
  }
  if (type === 'area') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} onClick={(s: any) => s?.activeLabel && handle(String(s.activeLabel))}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e6eef3" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
          <Tooltip />
          <Area type="monotone" dataKey="value" stroke="#3a607b" fill="#c9dbe6" />
        </AreaChart>
      </ResponsiveContainer>
    )
  }
  if (type === 'pie' || type === 'donut') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={type === 'donut' ? 45 : 0}
            outerRadius={80}
            paddingAngle={2}
            cursor="pointer"
            onClick={(_: unknown, index: number) => {
              const row = data[index]
              if (row) handle(row.name)
            }}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    )
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} onClick={(s: any) => s?.activeLabel && handle(String(s.activeLabel))}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e6eef3" />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" height={60} />
        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
        <Tooltip />
        <Bar dataKey="value" fill="#3a607b" radius={[4, 4, 0, 0]} cursor="pointer" />
      </BarChart>
    </ResponsiveContainer>
  )
}

type DashModel = {
  kpis: Array<{ label: string; value: string | number; hint: string; to?: string }>
  chart: Array<{ name: string; value: number }>
  alerts: Array<{ label: string; to: string }>
  tasks: Array<{ id: string; title: string; meta: string; to: string }>
  table: { columns: string[]; rows: string[][] }
}

function buildModel(moduleId: string, raw: Record<string, any>): DashModel {
  if (moduleId === 'parts') {
    const parts = raw.parts ?? []
    const pos = raw.pos ?? []
    const suppliers = raw.suppliers ?? []
    const low = parts.filter((p: any) => Number(p.qtyOnHand ?? p.quantity ?? 0) <= Number(p.reorderLevel ?? 5))
    return {
      kpis: [
        { label: 'Parts SKUs', value: parts.length, hint: 'Catalog items', to: '/parts' },
        { label: 'Low stock', value: low.length, hint: 'At/below reorder', to: '/parts' },
        { label: 'Open POs', value: pos.length, hint: 'Purchase orders', to: '/purchase-orders' },
        { label: 'Suppliers', value: suppliers.length, hint: 'Active suppliers', to: '/suppliers' },
      ],
      chart: [
        { name: 'SKUs', value: parts.length },
        { name: 'Low stock', value: low.length },
        { name: 'POs', value: pos.length },
        { name: 'Suppliers', value: suppliers.length },
      ],
      alerts: low.slice(0, 5).map((p: any) => ({
        label: `Low stock: ${p.partNumber || p.name}`,
        to: '/parts',
      })),
      tasks: pos.slice(0, 6).map((po: any) => ({
        id: po.id,
        title: po.poNumber || 'Purchase order',
        meta: po.status || 'open',
        to: '/purchase-orders',
      })),
      table: {
        columns: ['Part', 'On hand', 'Reorder'],
        rows: parts.slice(0, 8).map((p: any) => [
          String(p.partNumber || p.name || '—'),
          String(p.qtyOnHand ?? p.quantity ?? 0),
          String(p.reorderLevel ?? 5),
        ]),
      },
    }
  }

  if (moduleId === 'accounting') {
    const summary = raw.accounting
    const invoices = raw.invoices ?? []
    const outstanding = invoices.filter((i: any) => i.status === 'posted' || i.status === 'partial')
    return {
      kpis: [
        { label: 'Revenue', value: formatCurrency(summary?.revenue ?? 0), hint: 'Posted total', to: '/accounting' },
        { label: 'Collected', value: formatCurrency(summary?.collected ?? 0), hint: 'Payments in', to: '/accounting' },
        { label: 'Outstanding', value: formatCurrency(summary?.outstanding ?? 0), hint: 'Due amount', to: '/accounting' },
        { label: 'Invoices', value: summary?.invoiceCount ?? invoices.length, hint: 'All statuses', to: '/accounting' },
      ],
      chart: [
        { name: 'Revenue', value: Number(summary?.revenue ?? 0) },
        { name: 'Collected', value: Number(summary?.collected ?? 0) },
        { name: 'Outstanding', value: Number(summary?.outstanding ?? 0) },
      ],
      alerts: outstanding.slice(0, 5).map((inv: any) => ({
        label: `Outstanding ${inv.invoiceNumber}`,
        to: '/accounting',
      })),
      tasks: outstanding.slice(0, 6).map((inv: any) => ({
        id: inv.id,
        title: inv.invoiceNumber,
        meta: `${inv.status} · ${formatCurrency(inv.balanceDue ?? inv.total ?? 0)}`,
        to: '/accounting',
      })),
      table: {
        columns: ['Invoice', 'Status', 'Total'],
        rows: invoices.slice(0, 8).map((inv: any) => [
          String(inv.invoiceNumber),
          String(inv.status),
          formatCurrency(inv.total ?? 0),
        ]),
      },
    }
  }

  if (moduleId === 'hr') {
    const employees = raw.employees ?? []
    const active = employees.filter((e: any) => e.status === 'active' || !e.status)
    return {
      kpis: [
        { label: 'Employees', value: employees.length, hint: 'Workforce', to: '/hr' },
        { label: 'Active', value: active.length, hint: 'Currently active', to: '/hr' },
        { label: 'Inactive', value: employees.length - active.length, hint: 'Not active', to: '/hr' },
        { label: 'Departments', value: new Set(employees.map((e: any) => e.department || 'General')).size, hint: 'Org units', to: '/hr' },
      ],
      chart: [
        { name: 'Active', value: active.length },
        { name: 'Inactive', value: Math.max(0, employees.length - active.length) },
      ],
      alerts: employees.slice(0, 3).map((e: any) => ({
        label: `Review employee ${e.name || e.employeeNumber}`,
        to: e.id ? `/hr/employees/${e.id}` : '/hr',
      })),
      tasks: employees.slice(0, 6).map((e: any) => ({
        id: e.id,
        title: e.name || e.employeeNumber || 'Employee',
        meta: e.department || e.role || '—',
        to: e.id ? `/hr/employees/${e.id}` : '/hr',
      })),
      table: {
        columns: ['Employee', 'Department', 'Status'],
        rows: employees.slice(0, 8).map((e: any) => [
          String(e.name || e.employeeNumber || '—'),
          String(e.department || '—'),
          String(e.status || 'active'),
        ]),
      },
    }
  }

  if (moduleId === 'crm') {
    const leads = raw.leads ?? []
    const campaigns = raw.campaigns ?? []
    return {
      kpis: [
        { label: 'Leads', value: leads.length, hint: 'Pipeline', to: '/crm' },
        { label: 'Campaigns', value: campaigns.length, hint: 'Marketing', to: '/crm' },
        { label: 'Open leads', value: leads.filter((l: any) => l.stage !== 'won' && l.stage !== 'lost').length, hint: 'In progress', to: '/crm' },
        { label: 'Won', value: leads.filter((l: any) => l.stage === 'won').length, hint: 'Converted', to: '/crm' },
      ],
      chart: [
        { name: 'Leads', value: leads.length },
        { name: 'Campaigns', value: campaigns.length },
        { name: 'Open', value: leads.filter((l: any) => l.stage !== 'won' && l.stage !== 'lost').length },
      ],
      alerts: leads.slice(0, 4).map((l: any) => ({
        label: `Follow up: ${l.name || l.title || 'Lead'}`,
        to: '/crm',
      })),
      tasks: leads.slice(0, 6).map((l: any) => ({
        id: l.id,
        title: l.name || l.title || 'Lead',
        meta: l.stage || 'new',
        to: '/crm',
      })),
      table: {
        columns: ['Lead', 'Stage', 'Channel'],
        rows: leads.slice(0, 8).map((l: any) => [
          String(l.name || l.title || '—'),
          String(l.stage || '—'),
          String(l.channel || '—'),
        ]),
      },
    }
  }

  if (moduleId === 'system') {
    const staff = raw.staff ?? []
    return {
      kpis: [
        { label: 'Staff users', value: staff.length, hint: 'Workshop users', to: '/users' },
        { label: 'Active', value: staff.filter((u: any) => u.isActive !== false).length, hint: 'Can sign in', to: '/users' },
        { label: 'Roles', value: '—', hint: 'Permissions matrix', to: '/roles' },
        { label: 'Security', value: 'OK', hint: 'Settings', to: '/settings/security' },
      ],
      chart: [
        { name: 'Users', value: staff.length },
        { name: 'Active', value: staff.filter((u: any) => u.isActive !== false).length },
      ],
      alerts: [{ label: 'Review security settings', to: '/settings/security' }],
      tasks: staff.slice(0, 6).map((u: any) => ({
        id: u.id,
        title: u.name || u.email,
        meta: u.role || 'staff',
        to: '/users',
      })),
      table: {
        columns: ['User', 'Role', 'Status'],
        rows: staff.slice(0, 8).map((u: any) => [
          String(u.name || u.email),
          String(u.role || '—'),
          u.isActive === false ? 'inactive' : 'active',
        ]),
      },
    }
  }

  // overview + operations
  const dash = raw.dash
  const ros = raw.ros ?? []
  const byStatus = dash?.byStatus ?? {}
  const chart = (Object.keys(JOB_STATUS_LABELS) as Array<keyof typeof JOB_STATUS_LABELS>).map((key) => ({
    name: JOB_STATUS_LABELS[key].replace('Waiting for ', 'Wait '),
    value: Number(byStatus[key] ?? ros.filter((r: any) => r.status === key).length),
  }))
  const waitingParts = ros.filter((r: any) => r.status === 'waiting_for_parts')
  const waitingApproval = ros.filter((r: any) => r.status === 'waiting_for_approval')
  const ready = ros.filter((r: any) => r.status === 'ready_for_delivery')

  return {
    kpis: [
      { label: 'Active WIP', value: dash?.activeCount ?? ros.filter((r: any) => r.status !== 'delivered').length, hint: 'Open repair orders', to: '/repair-orders' },
      { label: 'Waiting parts', value: waitingParts.length, hint: 'Blocked on inventory', to: '/repair-orders' },
      { label: 'Waiting approval', value: waitingApproval.length, hint: 'Customer/estimate', to: '/estimations' },
      { label: 'Ready', value: ready.length, hint: 'Delivery queue', to: '/job-board' },
    ],
    chart,
    alerts: [
      ...waitingParts.slice(0, 2).map((r: any) => ({ label: `${r.roNumber} waiting parts`, to: `/repair-orders/${r.id}` })),
      ...waitingApproval.slice(0, 2).map((r: any) => ({ label: `${r.roNumber} waiting approval`, to: `/repair-orders/${r.id}` })),
    ],
    tasks: ros.slice(0, 6).map((r: any) => ({
      id: r.id,
      title: r.roNumber,
      meta: `${r.status.replace(/_/g, ' ')} · ${r.percentComplete ?? 0}%`,
      to: `/repair-orders/${r.id}`,
    })),
    table: {
      columns: ['RO', 'Status', '%'],
      rows: ros.slice(0, 8).map((r: any) => [
        String(r.roNumber),
        String(r.status.replace(/_/g, ' ')),
        `${r.percentComplete ?? 0}%`,
      ]),
    },
  }
}
