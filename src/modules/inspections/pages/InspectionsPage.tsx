import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { deleteInspection, listInspections } from '@/shared/api/workshopApi'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'
import { formatDate, fullName } from '@/shared/utils/format'

export function InspectionsPage() {
  const navigate = useNavigate()
  const workshopScope = useWorkshopScope()
  const { can } = usePermissions()
  const canWrite = can('inspections:write')
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: deleteInspection,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inspections'] }),
  })
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['inspections', workshopScope],
    queryFn: listInspections,
  })
  const { getCustomer, getVehicle } = useCustomerVehicleMaps()

  return (
    <div>
      <PageHeader
        title="Inspection reports"
        subtitle="3 levels: Required Replace / Replace Next Time / Good Condition — with photos, videos, complaints, e-signature."
        actions={
          canWrite ? (
            <Link to="/inspections/new">
              <Button>
                <Plus className="h-4 w-4" />
                New inspection
              </Button>
            </Link>
          ) : undefined
        }
      />

      <div className="grid gap-3">
        {isLoading && <p className="text-sm text-steel-500">Loading…</p>}
        {rows.map((ins) => {
          const c = getCustomer(ins.customerId)
          const v = getVehicle(ins.vehicleId)
          return (
            <div
              key={ins.id}
              className="cursor-pointer rounded-lg border border-steel-200 bg-white p-4 hover:bg-steel-50/80"
              onClick={() => navigate(`/inspections/${ins.id}`)}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-semibold">{ins.inspectionNumber}</p>
                  <p className="text-sm text-steel-600">
                    {c ? fullName(c.firstName, c.secondName) : '—'} · {v?.plateNumber}
                  </p>
                  <p className="mt-1 text-xs text-steel-500">
                    By {ins.creatorName} · {formatDate(ins.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <Badge tone={ins.signed ? 'green' : 'amber'}>
                    {ins.signed ? 'Signed' : 'Awaiting signature'}
                  </Badge>
                  <Link to={`/inspections/${ins.id}`}>
                    <Button size="sm" variant="secondary">
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Button>
                  </Link>
                  {canWrite && (
                    <Link to={`/inspections/${ins.id}/edit`}>
                      <Button size="sm" variant="secondary">
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </Link>
                  )}
                  {canWrite && (
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={remove.isPending}
                      onClick={() => {
                        if (confirm('Delete this inspection report?')) remove.mutate(ins.id)
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {ins.items.map((item) => (
                  <Badge
                    key={item.id}
                    tone={
                      item.level === 'required_replace'
                        ? 'red'
                        : item.level === 'replace_next_time'
                          ? 'orange'
                          : 'green'
                    }
                  >
                    {item.area}: {item.level.replaceAll('_', ' ')}
                  </Badge>
                ))}
              </ul>
              {ins.complaints && (
                <p className="mt-2 text-sm text-steel-700">Complaints: {ins.complaints}</p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
