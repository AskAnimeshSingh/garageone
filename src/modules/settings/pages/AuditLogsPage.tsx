import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { listAuditLogs } from '@/shared/api/adminApi'
import { exportAuditLogs } from '@/shared/api/platformApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { formatDateTime } from '@/shared/utils/format'

export function AuditLogsPage() {
  const { t } = useTranslation()
  const [action, setAction] = useState('')
  const [entity, setEntity] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [applied, setApplied] = useState({ action: '', entity: '', dateFrom: '', dateTo: '' })
  const [exportError, setExportError] = useState<string | null>(null)

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['audit-logs', applied],
    queryFn: () => listAuditLogs(100, applied),
  })

  return (
    <div>
      <PageHeader
        title={t('nav.audit')}
        subtitle="Filterable audit trail of sensitive admin actions. Export PDF or Excel."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                exportAuditLogs('xlsx', applied).catch((e) =>
                  setExportError(getApiErrorMessage(e)),
                )
              }
            >
              Export Excel
            </Button>
            <Button
              variant="accent"
              onClick={() =>
                exportAuditLogs('pdf', applied).catch((e) =>
                  setExportError(getApiErrorMessage(e)),
                )
              }
            >
              Export PDF
            </Button>
          </>
        }
      />

      {exportError && <p className="mb-3 text-sm text-danger-500">{exportError}</p>}

      <Card title="Filters" className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input label="Action contains" value={action} onChange={(e) => setAction(e.target.value)} />
          <Input label="Entity contains" value={entity} onChange={(e) => setEntity(e.target.value)} />
          <Input
            label="From"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <Input label="To" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        <div className="mt-3">
          <Button
            onClick={() => setApplied({ action, entity, dateFrom, dateTo })}
          >
            Apply filters
          </Button>
        </div>
      </Card>

      <Card title="Audit entries">
        {isLoading && <p className="text-sm text-steel-500">{t('common.loading')}</p>}
        {error && (
          <p className="text-sm text-danger-500">
            {getApiErrorMessage(error, 'Failed to load')}
          </p>
        )}
        {!isLoading && !error && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-steel-100 text-left text-xs text-steel-500 uppercase">
                  <th className="pb-2 pr-4">When</th>
                  <th className="pb-2 pr-4">User</th>
                  <th className="pb-2 pr-4">Action</th>
                  <th className="pb-2 pr-4">Entity</th>
                  <th className="pb-2">Meta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100">
                {data.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2 pr-4 whitespace-nowrap text-steel-600">
                      {formatDateTime(row.createdAt)}
                    </td>
                    <td className="py-2 pr-4">
                      {row.userName ?? '—'}
                      {row.userEmail && (
                        <span className="block text-xs text-steel-500">{row.userEmail}</span>
                      )}
                    </td>
                    <td className="py-2 pr-4 font-mono text-xs">{row.action}</td>
                    <td className="py-2 pr-4">
                      {row.entity}
                      {row.entityId && (
                        <span className="block font-mono text-xs text-steel-500">
                          {row.entityId}
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-xs text-steel-600">
                      {row.meta ? JSON.stringify(row.meta) : '—'}
                    </td>
                  </tr>
                ))}
                {data.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-4 text-steel-500">
                      No audit entries matched.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
