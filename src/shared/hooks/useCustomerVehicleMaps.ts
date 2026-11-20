import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listCustomers, listVehicles } from '@/shared/api/workshopApi'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'

export function useCustomerVehicleMaps() {
  const workshopScope = useWorkshopScope()
  const { data: customers = [] } = useQuery({
    queryKey: ['customers', '', workshopScope],
    queryFn: () => listCustomers(''),
  })
  const { data: vehicles = [] } = useQuery({
    queryKey: ['vehicles', workshopScope],
    queryFn: () => listVehicles(),
  })

  const customerById = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers])
  const vehicleById = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles])

  return {
    customers,
    vehicles,
    getCustomer: (id: string) => customerById.get(id),
    getVehicle: (id: string) => vehicleById.get(id),
  }
}
