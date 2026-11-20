import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  approveEstimation,
  deleteEstimation,
  denyEstimation,
  listEstimations,
} from '@/shared/api/workshopApi'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { useAuthStore } from '@/shared/stores/authStore'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'
import { calcLinesTotal, formatCurrency, fullName } from '@/shared/utils/format'

export function EstimationsPage() {
  const user = useAuthStore((s) => s.user)!
  const workshopScope = useWorkshopScope()
  const navigate = useNavigate()
  const { can } = usePermissions()
  const canWrite = can('estimations:write')
  const qc = useQueryClient()
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['estimations', workshopScope],
    queryFn: listEstimations,
  })
  const { getCustomer, getVehicle } = useCustomerVehicleMaps()

  const approve = useMutation({
    mutationFn: (id: string) => approveEstimation(id, user),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['estimations'] })
      qc.invalidateQueries({ queryKey: ['repair-orders'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const deny = useMutation({
    mutationFn: denyEstimation,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['estimations'] }),
  })

  const remove = useMutation({
    mutationFn: deleteEstimation,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['estimations'] }),
  })

  return (
    <div>
      <PageHeader
        title="Estimations"
        subtitle="Create estimates, share via WhatsApp/Email/SMS for e-signature approval, then auto-convert to RO."
        actions={
          <Link to="/estimations/new">
            <Button>
              <Plus className="h-4 w-4" />
              New estimation
            </Button>
          </Link>
        }
      />

      <div className="overflow-hidden rounded-lg border border-steel-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-steel-50 text-xs tracking-wide text-steel-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Estimation</th>
              <th className="px-4 py-3 font-medium">Customer / Vehicle</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Creator</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100">
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-steel-500">
                  Loading…
                </td>
              </tr>
            )}
            {rows.map((est) => {
              const c = getCustomer(est.customerId)
              const v = getVehicle(est.vehicleId)
              const { total } = calcLinesTotal(est.laborLines, est.partLines, est.discountPercent)
              const editable = est.status !== 'approved' && est.status !== 'denied'
              return (
                <tr
                  key={est.id}
                  className="cursor-pointer hover:bg-steel-50/80"
                  onClick={() => navigate(`/estimations/${est.id}`)}
                >
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs font-semibold">{est.estimationNumber}</p>
                    {est.sharedVia?.length ? (
                      <p className="text-xs text-steel-500">Shared: {est.sharedVia.join(', ')}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <p>{c ? fullName(c.firstName, c.secondName) : '—'}</p>
                    <p className="text-xs text-steel-500">{v?.plateNumber}</p>
                  </td>
                  <td className="px-4 py-3 font-medium">{formatCurrency(total)}</td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        est.status === 'approved'
                          ? 'green'
                          : est.status === 'denied'
                            ? 'red'
                            : est.status === 'sent'
                              ? 'blue'
                              : 'slate'
                      }
                    >
                      {est.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-steel-500">{est.creatorName}</td>
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <div className="flex flex-wrap gap-1">
                      <Link to={`/estimations/${est.id}`}>
                        <Button size="sm" variant="secondary">
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </Link>
                      {canWrite && editable && (
                        <Link to={`/estimations/${est.id}/edit`}>
                          <Button size="sm" variant="secondary">
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        </Link>
                      )}
                      {canWrite && (est.status === 'sent' || est.status === 'draft') && (
                        <>
                          <Button size="sm" onClick={() => approve.mutate(est.id)}>
                            Approve → RO
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => deny.mutate(est.id)}>
                            Deny
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={remove.isPending}
                            onClick={() => {
                              if (confirm('Delete this estimation?')) remove.mutate(est.id)
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
