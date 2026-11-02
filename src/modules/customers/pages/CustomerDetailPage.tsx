import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { listCustomers, listVehicles, listRepairOrders } from '@/shared/api/workshopApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Badge } from '@/shared/components/ui/Badge'
import { Button } from '@/shared/components/ui/Button'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { fullName, formatDate } from '@/shared/utils/format'

export function CustomerDetailPage() {
  const { id } = useParams()
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: () => listCustomers() })
  const { data: vehicles = [] } = useQuery({ queryKey: ['vehicles'], queryFn: () => listVehicles() })
  const { data: ros = [] } = useQuery({ queryKey: ['repair-orders'], queryFn: () => listRepairOrders() })

  const customer = customers.find((c) => c.id === id)
  const custVehicles = vehicles.filter((v) => v.customerId === id)
  const history = ros.filter((r) => r.customerId === id)

  if (!customer) {
    return <p className="text-sm text-steel-500">Customer not found.</p>
  }

  return (
    <div>
      <PageHeader
        title={fullName(customer.firstName, customer.secondName)}
        subtitle={`${customer.customerNumber} · ${customer.type}`}
        actions={
          <>
            <Link to={`/vehicles/new?customerId=${customer.id}`}>
              <Button variant="secondary">Add vehicle</Button>
            </Link>
            <Link to={`/repair-orders/new?customerId=${customer.id}`}>
              <Button>New RO</Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Profile" className="lg:col-span-1">
          <dl className="space-y-3 text-sm">
            <Row label="Mobile" value={customer.mobile} />
            <Row label="WhatsApp" value={customer.whatsapp} />
            <Row label="Email" value={customer.email || '—'} />
            <Row
              label="Status"
              value={
                <Badge tone={customer.status === 'active' ? 'green' : 'slate'}>{customer.status}</Badge>
              }
            />
            <Row
              label="Tags"
              value={
                customer.tags.length ? (
                  <div className="flex flex-wrap gap-1">
                    {customer.tags.map((t) => (
                      <Badge key={t}>{t}</Badge>
                    ))}
                  </div>
                ) : (
                  '—'
                )
              }
            />
            <Row label="Notes" value={customer.notes || '—'} />
            <Row label="Created" value={formatDate(customer.createdAt)} />
          </dl>
        </Card>

        <Card title="Vehicles" className="lg:col-span-2">
          {custVehicles.length === 0 ? (
            <p className="text-sm text-steel-500">No vehicles linked.</p>
          ) : (
            <ul className="divide-y divide-steel-100">
              {custVehicles.map((v) => (
                <li key={v.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium">
                      {v.manufacturer} {v.model} ({v.year})
                    </p>
                    <p className="font-mono text-xs text-steel-500">
                      {v.plateNumber} · VIN {v.chassis}
                    </p>
                    {v.preferences.length > 0 && (
                      <p className="mt-1 text-xs text-accent-600">Prefs: {v.preferences.join(', ')}</p>
                    )}
                  </div>
                  <Link to={`/vehicles/${v.id}`} className="text-sm text-steel-600 hover:underline">
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Vehicle / job history" className="mt-4">
        {history.length === 0 ? (
          <p className="text-sm text-steel-500">No repair orders yet.</p>
        ) : (
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs text-steel-500 uppercase">
              <tr>
                <th className="pb-2 font-medium">RO</th>
                <th className="pb-2 font-medium">Vehicle</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 font-medium">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-steel-100">
              {history.map((ro) => {
                const v = vehicles.find((x) => x.id === ro.vehicleId)
                return (
                  <tr key={ro.id}>
                    <td className="py-2">
                      <Link to={`/repair-orders/${ro.id}`} className="font-mono hover:underline">
                        {ro.roNumber}
                      </Link>
                    </td>
                    <td className="py-2">{v?.plateNumber}</td>
                    <td className="py-2">
                      <StatusBadge status={ro.status} />
                    </td>
                    <td className="py-2 text-steel-500">{formatDate(ro.createdAt)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  )
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-steel-500">{label}</dt>
      <dd className="mt-0.5 text-steel-900">{value}</dd>
    </div>
  )
}
