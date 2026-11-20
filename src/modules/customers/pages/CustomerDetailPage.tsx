import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Pencil } from 'lucide-react'
import {
  deleteCustomer,
  getCustomerById,
  listVehicles,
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
import { fullName, formatCurrency, formatDate } from '@/shared/utils/format'

export function CustomerDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { can } = usePermissions()
  const canWrite = can('customers:write')
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: () => deleteCustomer(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['customers'] })
      navigate('/customers')
    },
  })

  const {
    data: customer,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['customer', id],
    queryFn: () => getCustomerById(id),
    enabled: Boolean(id),
  })
  const { data: vehicles = [] } = useQuery({
    queryKey: ['vehicles'],
    queryFn: () => listVehicles(),
  })
  const { data: ros = [] } = useQuery({
    queryKey: ['repair-orders'],
    queryFn: () => listRepairOrders(),
  })

  const custVehicles = vehicles.filter((v) => v.customerId === id)
  const history = ros.filter((r) => r.customerId === id)

  if (isLoading) return <p className="text-sm text-steel-500">Loading customer…</p>
  if (error || !customer) {
    return (
      <div>
        <p className="text-sm text-danger-500">
          {getApiErrorMessage(error, 'Customer not found')}
        </p>
        <Link to="/customers" className="mt-3 inline-block text-sm underline">
          Back to list
        </Link>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={fullName(customer.firstName, customer.secondName)}
        subtitle={`${customer.customerNumber} · ${customer.type}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/customers')}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            {canWrite && (
              <Button onClick={() => navigate(`/customers/${customer.id}/edit`)}>
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            )}
            {can('vehicles:write') && (
              <Link to={`/vehicles/new?customerId=${customer.id}`}>
                <Button variant="secondary">Add vehicle</Button>
              </Link>
            )}
            {can('repair_orders:write') && (
              <Link to={`/repair-orders/new?customerId=${customer.id}`}>
                <Button>New RO</Button>
              </Link>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Profile" className="lg:col-span-1">
          <dl className="space-y-3 text-sm">
            <Row label="Mobile" value={customer.mobile} />
            <Row label="WhatsApp" value={customer.whatsapp} />
            <Row label="Alternate phone" value={customer.alternatePhone || '—'} />
            <Row label="Email" value={customer.email || '—'} />
            <Row label="National ID" value={customer.nationalId || '—'} />
            <Row
              label="Status"
              value={
                <Badge
                  tone={
                    customer.status === 'active'
                      ? 'green'
                      : customer.status === 'blacklisted'
                        ? 'red'
                        : 'slate'
                  }
                >
                  {customer.status}
                </Badge>
              }
            />
            <Row
              label="Tags"
              value={
                customer.tags?.length ? (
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
            <Row label="Address" value={customer.address || '—'} />
            <Row label="City" value={customer.city || '—'} />
            <Row label="Company" value={customer.companyName || '—'} />
            <Row label="Tax number" value={customer.taxNumber || '—'} />
            <Row
              label="Credit limit"
              value={
                customer.creditLimit != null
                  ? formatCurrency(customer.creditLimit)
                  : '—'
              }
            />
            <Row label="Preferred contact" value={customer.preferredContact || '—'} />
            <Row label="Language" value={customer.preferredLanguage || '—'} />
            <Row label="Source" value={customer.source || '—'} />
            <Row label="Notes" value={customer.notes || '—'} />
            <Row label="Created" value={formatDate(customer.createdAt)} />
          </dl>
          <div className="mt-4">
            <MediaAttachments
              entityType="customer"
              entityId={customer.id}
              label="Customer documents / photos"
              compact
              readOnly={!canWrite}
            />
          </div>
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
                      <p className="mt-1 text-xs text-accent-600">
                        Prefs: {v.preferences.join(', ')}
                      </p>
                    )}
                  </div>
                  <Link
                    to={`/vehicles/${v.id}`}
                    className="text-sm text-steel-600 hover:underline"
                  >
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
                      <Link
                        to={`/repair-orders/${ro.id}`}
                        className="font-mono hover:underline"
                      >
                        {ro.roNumber}
                      </Link>
                    </td>
                    <td className="py-2">{v?.plateNumber}</td>
                    <td className="py-2">
                      <StatusBadge status={ro.status} />
                    </td>
                    <td className="py-2 text-steel-500">
                      {formatDate(ro.createdAt)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>

      {canWrite && (
        <div className="mt-6">
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() => {
              if (
                confirm(
                  `Deactivate customer ${fullName(customer.firstName, customer.secondName)}? They will be hidden from lists.`,
                )
              ) {
                remove.mutate()
              }
            }}
          >
            Deactivate customer
          </Button>
        </div>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-steel-500">{label}</dt>
      <dd className="mt-0.5 break-words text-steel-900">{value}</dd>
    </div>
  )
}
