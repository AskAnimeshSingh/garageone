import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Eye, Pencil, Plus } from 'lucide-react'
import { listTechnicians } from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'
import { formatCurrency } from '@/shared/utils/format'

export function TechniciansPage() {
  const navigate = useNavigate()
  const workshopScope = useWorkshopScope()
  const { can } = usePermissions()
  const canWrite = can('technicians:write')

  const { data: technicians = [], isLoading, error } = useQuery({
    queryKey: ['technicians', workshopScope],
    queryFn: () => listTechnicians(true),
  })

  return (
    <div>
      <PageHeader
        title="Mechanics"
        subtitle="Workshop floor technicians — tap a row to open the full profile"
        actions={
          canWrite ? (
            <Button onClick={() => navigate('/technicians/new')}>
              <Plus className="h-4 w-4" />
              Add mechanic
            </Button>
          ) : undefined
        }
      />

      {error && (
        <p className="mb-3 text-sm text-danger-500">{getApiErrorMessage(error)}</p>
      )}

      {isLoading ? (
        <p className="text-sm text-steel-500">Loading mechanics…</p>
      ) : technicians.length === 0 ? (
        <p className="text-sm text-steel-500">No mechanics yet. Add one to get started.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-steel-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-steel-200 bg-steel-50 text-xs tracking-wide text-steel-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Specialty</th>
                <th className="px-4 py-3 font-medium">Level</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Salary</th>
                <th className="px-4 py-3 font-medium">Docs</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {technicians.map((t) => (
                <tr
                  key={t.id}
                  className="cursor-pointer border-b border-steel-100 last:border-0 hover:bg-steel-50/80"
                  onClick={() => navigate(`/technicians/${t.id}`)}
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-steel-900">{t.name}</div>
                    {t.phone && (
                      <div className="text-xs text-steel-500">{t.phone}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-steel-700">{t.specialty}</td>
                  <td className="px-4 py-3 capitalize text-steel-700">{t.level || 'mid'}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      <Badge
                        tone={
                          t.status === 'working'
                            ? 'blue'
                            : t.status === 'idle'
                              ? 'green'
                              : 'slate'
                        }
                      >
                        {t.status}
                      </Badge>
                      {t.isActive === false && <Badge tone="red">Inactive</Badge>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-steel-700">
                    {formatCurrency(t.baseSalary || 0)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={t.docsVerified ? 'green' : 'amber'}>
                      {t.docsVerified ? 'Verified' : 'Pending'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex gap-1">
                      <Link to={`/technicians/${t.id}`}>
                        <Button size="sm" variant="secondary">
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </Link>
                      {canWrite && (
                        <Link to={`/technicians/${t.id}/edit`}>
                          <Button size="sm" variant="secondary">
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
