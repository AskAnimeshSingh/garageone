import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { listVehicles } from '@/shared/api/workshopApi'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { fullName } from '@/shared/utils/format'

export function VehiclesPage() {
  const { data: vehicles = [], isLoading } = useQuery({
    queryKey: ['vehicles'],
    queryFn: () => listVehicles(),
  })
  const { getCustomer } = useCustomerVehicleMaps()

  return (
    <div>
      <PageHeader
        title="Vehicles"
        subtitle="Chassis must be 17 characters. Manufacturer → model cascading dropdowns."
        actions={
          <Link to="/vehicles/new">
            <Button>
              <Plus className="h-4 w-4" />
              New vehicle
            </Button>
          </Link>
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
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100">
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-steel-500">
                  Loading…
                </td>
              </tr>
            )}
            {vehicles.map((v) => {
              const c = getCustomer(v.customerId)
              return (
                <tr key={v.id} className="hover:bg-steel-50/70">
                  <td className="px-4 py-3">
                    <Link to={`/vehicles/${v.id}`} className="font-medium hover:underline">
                      {v.manufacturer} {v.model}
                    </Link>
                    <p className="text-xs text-steel-500">{v.year}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{v.plateNumber}</td>
                  <td className="px-4 py-3 font-mono text-xs">{v.chassis}</td>
                  <td className="px-4 py-3">
                    {c ? fullName(c.firstName, c.secondName) : '—'}
                  </td>
                  <td className="px-4 py-3">{v.mileageKm?.toLocaleString() ?? '—'} km</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
