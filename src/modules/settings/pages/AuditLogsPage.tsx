import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { listAuditLogs } from '@/shared/api/adminApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { formatDateTime } from '@/shared/utils/format'

export function AuditLogsPage() {
  const { t } = useTranslation()
  const { data = [], isLoading, error } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => listAuditLogs(100),
  })

  return (
    <div>
      <PageHeader
        title={t('nav.audit')}
        subtitle="Recent POST, PATCH, and DELETE actions across the admin API (passwords excluded from metadata)."
      />

      <Card title="Latest 100 entries">
        {isLoading && <p className="text-sm text-steel-500">{t('common.loading')}</p>}
        {error && (
          <p className="text-sm text-danger-500">{(error as Error)?.message ?? 'Failed to load'}</p>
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
                        <span className="block font-mono text-xs text-steel-500">{row.entityId}</span>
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
                      No audit entries yet. Mutations will appear here.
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
