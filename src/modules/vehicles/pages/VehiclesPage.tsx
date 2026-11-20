import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { deleteVehicle, listVehicles } from '@/shared/api/workshopApi'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { fullName } from '@/shared/utils/format'

export function VehiclesPage() {
  const navigate = useNavigate()
  const workshopScope = useWorkshopScope()
  const { can } = usePermissions()
  const canWrite = can('vehicles:write')
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: deleteVehicle,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vehicles'] }),
  })
  const { data: vehicles = [], isLoading } = useQuery({
    queryKey: ['vehicles', workshopScope],
    queryFn: () => listVehicles(),
  })
  const { getCustomer } = useCustomerVehicleMaps()

  return (
    <div>
      <PageHeader
        title="Vehicles"
        subtitle="Chassis must be 17 characters. Manufacturer → model cascading dropdowns."
        actions={
          canWrite ? (
            <Link to="/vehicles/new">
              <Button>
                <Plus className="h-4 w-4" />
                New vehicle
              </Button>
            </Link>
          ) : undefined
        }
      />

      <div className="overflow-hidden rounded-lg border border-steel-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-steel-50 text-xs tracking-wide text-steel-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Vehicle</th>
              <th className="px-4 py-3 font-medium">Plate</th>
              <th className="px-4 py-3 font-medium">Chassis</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Mileage</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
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
            {vehicles.map((v) => {
              const c = getCustomer(v.customerId)
              return (
                <tr
                  key={v.id}
                  className="cursor-pointer hover:bg-steel-50/70"
                  onClick={() => navigate(`/vehicles/${v.id}`)}
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-steel-900">
                      {v.manufacturer} {v.model}
                    </p>
                    <p className="text-xs text-steel-500">{v.year}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{v.plateNumber}</td>
                  <td className="px-4 py-3 font-mono text-xs">{v.chassis}</td>
                  <td className="px-4 py-3">
                    {c ? fullName(c.firstName, c.secondName) : '—'}
                  </td>
                  <td className="px-4 py-3">{v.mileageKm?.toLocaleString() ?? '—'} km</td>
                  <td
                    className="px-4 py-3 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex gap-1">
                      <Link to={`/vehicles/${v.id}`}>
                        <Button size="sm" variant="secondary">
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      </Link>
                      {canWrite && (
                        <Link to={`/vehicles/${v.id}/edit`}>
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
                            if (
                              confirm(
                                `Delete vehicle ${v.plateNumber}? This hides it from lists.`,
                              )
                            ) {
                              remove.mutate(v.id)
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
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
