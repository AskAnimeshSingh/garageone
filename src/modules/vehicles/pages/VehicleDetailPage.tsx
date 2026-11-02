import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { getCustomerById, listRepairOrders, listVehicles } from '@/shared/api/workshopApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Badge } from '@/shared/components/ui/Badge'
import { Button } from '@/shared/components/ui/Button'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { formatDate, fullName } from '@/shared/utils/format'

export function VehicleDetailPage() {
  const { id } = useParams()
  const { data: vehicles = [] } = useQuery({ queryKey: ['vehicles'], queryFn: () => listVehicles() })
  const { data: ros = [] } = useQuery({ queryKey: ['repair-orders'], queryFn: () => listRepairOrders() })
  const vehicle = vehicles.find((v) => v.id === id)
  const { data: customer } = useQuery({
    queryKey: ['customer', vehicle?.customerId],
    queryFn: () => getCustomerById(vehicle!.customerId),
    enabled: !!vehicle?.customerId,
  })
  const history = ros.filter((r) => r.vehicleId === id)
  const openWip = history.filter((r) => r.status !== 'delivered')

  if (!vehicle) return <p className="text-sm text-steel-500">Vehicle not found.</p>

  return (
    <div>
      <PageHeader
        title={`${vehicle.manufacturer} ${vehicle.model}`}
        subtitle={`${vehicle.plateNumber} · ${vehicle.year}`}
        actions={
          <Link to={`/repair-orders/new?vehicleId=${vehicle.id}&customerId=${vehicle.customerId}`}>
            <Button>Open repair order</Button>
          </Link>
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
    </div>
  )
}
