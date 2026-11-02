import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getOperationsReport } from '@/shared/api/adminApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Badge } from '@/shared/components/ui/Badge'
import { JOB_STATUS_LABELS, type JobCardStatus } from '@/shared/types'
import { formatCurrency } from '@/shared/utils/format'

export function ReportsPage() {
  const { t } = useTranslation()
  const { data, isLoading, error } = useQuery({
    queryKey: ['reports', 'operations'],
    queryFn: getOperationsReport,
  })

  if (isLoading) return <p className="text-sm text-steel-500">{t('common.loading')}</p>
  if (error || !data) {
    return (
      <p className="text-sm text-danger-500">{(error as Error)?.message ?? 'Failed to load reports'}</p>
    )
  }

  const statusRows = (Object.keys(JOB_STATUS_LABELS) as JobCardStatus[]).map((key) => ({
    key,
    label: JOB_STATUS_LABELS[key],
    count: data.jobStatusCounts[key] ?? 0,
  }))

  return (
    <div>
      <PageHeader
        title={t('nav.reports')}
        subtitle="Operations snapshot: WIP aging, advisor activity, receivables, stock, and technician load."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Card title="Unpaid invoices">
          <p className="text-3xl font-semibold text-steel-900">{data.unpaidInvoices.count}</p>
          <p className="mt-1 text-sm text-steel-500">
            Outstanding {formatCurrency(data.unpaidInvoices.amount)}
          </p>
        </Card>
        <Card title="Open WIP (aging list)">
          <p className="text-3xl font-semibold text-steel-900">{data.wipAging.length}</p>
          <p className="mt-1 text-sm text-steel-500">Non-delivered repair orders</p>
        </Card>
        <Card title="Low stock SKUs">
          <p className="text-3xl font-semibold text-amber-700">{data.lowStockParts.length}</p>
          <p className="mt-1 text-sm text-steel-500">At or below reorder minimum</p>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Job status counts">
          <table className="min-w-full text-sm">
            <tbody className="divide-y divide-steel-100">
              {statusRows.map((row) => (
                <tr key={row.key}>
                  <td className="py-2">{row.label}</td>
                  <td className="py-2 text-right font-medium">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Advisor stats">
          {data.advisorStats.length === 0 ? (
            <p className="text-sm text-steel-500">No advisor activity yet.</p>
          ) : (
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-steel-500 uppercase">
                  <th className="pb-2">Advisor</th>
                  <th className="pb-2 text-right">ROs</th>
                  <th className="pb-2 text-right">Est. OK</th>
                  <th className="pb-2 text-right">Est. Denied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100">
                {data.advisorStats.map((a) => (
                  <tr key={a.creatorName}>
                    <td className="py-2 font-medium">{a.creatorName}</td>
                    <td className="py-2 text-right">{a.repairOrders}</td>
                    <td className="py-2 text-right text-green-700">{a.estimationsApproved}</td>
                    <td className="py-2 text-right text-amber-800">{a.estimationsDenied}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card title="WIP aging" className="xl:col-span-2">
          {data.wipAging.length === 0 ? (
            <p className="text-sm text-steel-500">No open WIP.</p>
          ) : (
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-steel-500 uppercase">
                  <th className="pb-2">RO</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2 text-right">Days open</th>
                  <th className="pb-2 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100">
                {data.wipAging.slice(0, 20).map((row) => (
                  <tr key={row.id}>
                    <td className="py-2">
                      <Link to={`/repair-orders/${row.id}`} className="font-mono hover:underline">
                        {row.roNumber}
                      </Link>
                    </td>
                    <td className="py-2">
                      <Badge tone="slate">{row.status.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="py-2 text-right font-medium">{row.daysOpen}</td>
                    <td className="py-2 text-right text-steel-500">{row.createdAt.slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card title="Low stock parts">
          {data.lowStockParts.length === 0 ? (
            <p className="text-sm text-steel-500">All parts above reorder levels.</p>
          ) : (
            <ul className="divide-y divide-steel-100 text-sm">
              {data.lowStockParts.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2">
                  <span>
                    <span className="font-mono text-xs">{p.partNumber}</span>
                    <span className="ml-2">{p.name}</span>
                  </span>
                  <Badge tone="amber">
                    {p.quantity} / min {p.minReorderQty}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Technician load">
          <ul className="divide-y divide-steel-100 text-sm">
            {data.technicianLoad.map((tech) => (
              <li key={tech.id} className="flex items-center justify-between py-2">
                <span>
                  <span className="font-medium">{tech.name}</span>
                  <span className="block text-xs text-steel-500">{tech.specialty}</span>
                </span>
                <span className="flex items-center gap-2">
                  <Badge tone={tech.status === 'working' ? 'blue' : tech.status === 'idle' ? 'green' : 'slate'}>
                    {tech.status}
                  </Badge>
                  {tech.currentRoId && (
                    <Link to={`/repair-orders/${tech.currentRoId}`} className="text-xs hover:underline">
                      On RO
                    </Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
