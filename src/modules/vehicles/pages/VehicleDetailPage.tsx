import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Pencil } from 'lucide-react'
import {
  deleteVehicle,
  getCustomerById,
  getVehicleById,
  listRepairOrders,
} from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Badge } from '@/shared/components/ui/Badge'
import { Button } from '@/shared/components/ui/Button'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { MediaAttachments } from '@/shared/components/media/MediaAttachments'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { formatDate, fullName } from '@/shared/utils/format'

export function VehicleDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { can } = usePermissions()
  const canWrite = can('vehicles:write')
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: () => deleteVehicle(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vehicles'] })
      navigate('/vehicles')
    },
  })

  const {
    data: vehicle,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['vehicle', id],
    queryFn: () => getVehicleById(id),
    enabled: Boolean(id),
  })
  const { data: ros = [] } = useQuery({
    queryKey: ['repair-orders'],
    queryFn: () => listRepairOrders(),
  })
  const { data: customer } = useQuery({
    queryKey: ['customer', vehicle?.customerId],
    queryFn: () => getCustomerById(vehicle!.customerId),
    enabled: !!vehicle?.customerId,
  })
  const history = ros.filter((r) => r.vehicleId === id)
  const openWip = history.filter((r) => r.status !== 'delivered')

  if (isLoading) return <p className="text-sm text-steel-500">Loading vehicle…</p>
  if (error || !vehicle) {
    return (
      <div>
        <p className="text-sm text-danger-500">
          {getApiErrorMessage(error, 'Vehicle not found')}
        </p>
        <Link to="/vehicles" className="mt-3 inline-block text-sm underline">
          Back to list
        </Link>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={`${vehicle.manufacturer} ${vehicle.model}`}
        subtitle={`${vehicle.plateNumber} · ${vehicle.year}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/vehicles')}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            {canWrite && (
              <Button onClick={() => navigate(`/vehicles/${vehicle.id}/edit`)}>
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            )}
            {can('repair_orders:write') && (
              <Link to={`/repair-orders/new?vehicleId=${vehicle.id}&customerId=${vehicle.customerId}`}>
                <Button variant="secondary">Open repair order</Button>
              </Link>
            )}
          </>
        }
      />

      {openWip.length > 0 && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>WIP popup:</strong> This vehicle has {openWip.length} unfinished repair order(s)
          ({openWip.map((r) => r.roNumber).join(', ')}).
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Vehicle details">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-steel-500">Chassis</dt>
              <dd className="font-mono">{vehicle.chassis}</dd>
            </div>
            <div>
              <dt className="text-xs text-steel-500">Customer</dt>
              <dd>
                {customer ? (
                  <Link to={`/customers/${customer.id}`} className="hover:underline">
                    {fullName(customer.firstName, customer.secondName)}
                  </Link>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-steel-500">Registration</dt>
              <dd>{formatDate(vehicle.registrationDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-steel-500">Mileage</dt>
              <dd>{vehicle.mileageKm?.toLocaleString() ?? '—'} km</dd>
            </div>
            <div>
              <dt className="text-xs text-steel-500">Preferences</dt>
              <dd className="flex flex-wrap gap-1">
                {vehicle.preferences.length
                  ? vehicle.preferences.map((p) => <Badge key={p} tone="amber">{p}</Badge>)
                  : '—'}
              </dd>
            </div>
          </dl>
          <div className="mt-4">
            <MediaAttachments
              entityType="vehicle"
              entityId={vehicle.id}
              label="Condition / check-in photos"
              compact
            />
          </div>
        </Card>

        <Card title="Service history" className="lg:col-span-2">
          {history.length === 0 ? (
            <p className="text-sm text-steel-500">No previous job cards.</p>
          ) : (
            <ul className="divide-y divide-steel-100">
              {history.map((ro) => (
                <li key={ro.id} className="flex items-center justify-between py-3">
                  <div>
                    <Link to={`/repair-orders/${ro.id}`} className="font-mono text-sm hover:underline">
                      {ro.roNumber}
                    </Link>
                    <p className="text-xs text-steel-500">{formatDate(ro.createdAt)}</p>
                  </div>
                  <StatusBadge status={ro.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {canWrite && (
        <div className="mt-6">
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() => {
              if (confirm(`Delete vehicle ${vehicle.plateNumber}?`)) remove.mutate()
            }}
          >
            Delete vehicle
          </Button>
        </div>
      )}
    </div>
  )
}
