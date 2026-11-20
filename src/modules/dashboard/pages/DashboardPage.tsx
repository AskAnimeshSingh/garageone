import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  PackageSearch,
  UserRound,
  Wrench,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getDashboardStats } from '@/shared/api/workshopApi'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Badge } from '@/shared/components/ui/Badge'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { JOB_STATUS_LABELS } from '@/shared/types'
import { fullName } from '@/shared/utils/format'

export function DashboardPage() {
  const { t } = useTranslation()
  const { getCustomer, getVehicle } = useCustomerVehicleMaps()
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => getDashboardStats(),
  })

  const chartData = data
    ? (Object.keys(JOB_STATUS_LABELS) as Array<keyof typeof JOB_STATUS_LABELS>).map((key) => ({
        name: JOB_STATUS_LABELS[key].replace('Waiting for ', 'Wait '),
        count: data.byStatus[key],
      }))
    : []

  return (
    <div>
      <PageHeader
        title={t('dashboard.title')}
        subtitle="Live view of vehicles in the workshop by job status, completion %, and mechanic availability."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Active WIP"
          value={data?.activeCount ?? '—'}
          icon={<Wrench className="h-4 w-4" />}
          hint="Open repair orders"
        />
        <Kpi
          label="Avg complete"
          value={data ? `${data.avgComplete}%` : '—'}
          icon={<CheckCircle2 className="h-4 w-4" />}
          hint="Across active jobs"
        />
        <Kpi
          label="Customer waiting"
          value={data?.waitingCustomers ?? '—'}
          icon={<AlertTriangle className="h-4 w-4" />}
          hint="Priority tagged"
        />
        <Kpi
          label="Bookings today"
          value={data?.bookingsToday ?? '—'}
          icon={<Clock3 className="h-4 w-4" />}
          hint="Scheduled arrivals"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Vehicles by job status" className="xl:col-span-2">
          <div className="h-64">
            {isLoading ? (
              <p className="text-sm text-steel-500">Loading…</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e6eef3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" height={60} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3a607b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card title="Mechanic availability">
          <ul className="space-y-3">
            {data?.technicians.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-steel-900">{t.name}</p>
                  <p className="text-xs text-steel-500">{t.specialty}</p>
                </div>
                <Badge
                  tone={t.status === 'working' ? 'blue' : t.status === 'idle' ? 'green' : 'slate'}
                >
                  {t.status}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card
          title="Status board"
          action={
            <Link to="/repair-orders" className="text-xs font-medium text-steel-600 hover:text-steel-900">
              View all
            </Link>
          }
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(JOB_STATUS_LABELS) as Array<keyof typeof JOB_STATUS_LABELS>).map((key) => (
              <div key={key} className="rounded-md border border-steel-100 bg-steel-50 px-3 py-2">
                <p className="text-xs text-steel-500">{JOB_STATUS_LABELS[key]}</p>
                <p className="mt-1 text-xl font-semibold text-steel-900">{data?.byStatus[key] ?? 0}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Recent repair orders">
          <ul className="divide-y divide-steel-100">
            {data?.recentRos.map((ro) => {
              const customer = getCustomer(ro.customerId)
              const vehicle = getVehicle(ro.vehicleId)
              return (
                <li key={ro.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link
                      to={`/repair-orders/${ro.id}`}
                      className="font-mono text-sm font-medium text-steel-900 hover:underline"
                    >
                      {ro.roNumber}
                    </Link>
                    <p className="truncate text-xs text-steel-500">
                      {customer ? fullName(customer.firstName, customer.secondName) : '—'} ·{' '}
                      {vehicle?.plateNumber}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={ro.status} />
                    <span className="text-xs text-steel-500">{ro.percentComplete}%</span>
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      <Card title="Quick operations" className="mt-4">
        <div className="flex flex-wrap gap-2">
          <LinkChip to="/repair-orders/new" icon={<Wrench className="h-3.5 w-3.5" />} label="New Repair Order" />
          <LinkChip to="/bookings" icon={<Clock3 className="h-3.5 w-3.5" />} label="Bookings" />
          <LinkChip to="/customers/new" icon={<UserRound className="h-3.5 w-3.5" />} label="New Customer" />
          <LinkChip to="/estimations/new" icon={<PackageSearch className="h-3.5 w-3.5" />} label="New Estimation" />
        </div>
      </Card>
    </div>
  )
}

function Kpi({
  label,
  value,
  hint,
  icon,
}: {
  label: string
  value: string | number
  hint: string
  icon: ReactNode
}) {
  return (
    <div className="rounded-lg border border-steel-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-steel-500">{label}</p>
        <span className="rounded-md bg-steel-100 p-2 text-steel-700">{icon}</span>
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-steel-950">{value}</p>
      <p className="mt-1 text-xs text-steel-500">{hint}</p>
    </div>
  )
}

function LinkChip({ to, icon, label }: { to: string; icon: ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2 rounded-md border border-steel-200 bg-white px-3 py-2 text-sm text-steel-800 hover:bg-steel-50"
    >
      {icon}
      {label}
    </Link>
  )
}
