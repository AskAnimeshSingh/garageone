import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, Plus, Trash2 } from 'lucide-react'
import { deleteRepairOrder, listRepairOrders } from '@/shared/api/workshopApi'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Badge } from '@/shared/components/ui/Badge'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { PAYMENT_TYPE_LABELS } from '@/shared/types'
import { calcLinesTotal, formatCurrency, fullName } from '@/shared/utils/format'
import { useState } from 'react'

export function RepairOrdersPage() {
  const navigate = useNavigate()
  const workshopScope = useWorkshopScope()
  const { can } = usePermissions()
  const canWrite = can('repair_orders:write')
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: deleteRepairOrder,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['repair-orders'] }),
  })
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['repair-orders', q, workshopScope],
    queryFn: () => listRepairOrders(q),
  })
  const { getCustomer, getVehicle } = useCustomerVehicleMaps()

  return (
    <div>
      <PageHeader
        title="Repair Orders"
        subtitle="Search by RO, chassis, plate, customer name or mobile. Track status from Not Started → Delivered."
        actions={
          canWrite ? (
            <Link to="/repair-orders/new">
              <Button>
                <Plus className="h-4 w-4" />
                New repair order
              </Button>
            </Link>
          ) : undefined
        }
      />

      <div className="mb-4 max-w-md">
        <Input
          placeholder="RO / chassis / plate / customer / mobile"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-steel-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-steel-50 text-xs tracking-wide text-steel-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Job card</th>
              <th className="px-4 py-3 font-medium">Customer / Vehicle</th>
              <th className="px-4 py-3 font-medium">Payment</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Complete</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Creator</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100">
            {isLoading && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-steel-500">
                  Loading…
                </td>
              </tr>
            )}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-steel-500">
                  No repair orders match your search.
                </td>
              </tr>
            )}
            {rows.map((ro) => {
              const c = getCustomer(ro.customerId)
              const v = getVehicle(ro.vehicleId)
              const { total } = calcLinesTotal(ro.laborLines, ro.partLines, ro.discountPercent)
              return (
                <tr
                  key={ro.id}
                  className="cursor-pointer hover:bg-steel-50/70"
                  onClick={() => navigate(`/repair-orders/${ro.id}`)}
                >
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs font-semibold text-steel-900">
                      {ro.roNumber}
                    </span>
                    {ro.customerWaiting && (
                      <div className="mt-1">
                        <Badge tone="orange">Customer waiting</Badge>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p>{c ? fullName(c.firstName, c.secondName) : '—'}</p>
                    <p className="text-xs text-steel-500">
                      {v?.plateNumber} · {v?.manufacturer} {v?.model}
                    </p>
                  </td>
                  <td className="px-4 py-3">{PAYMENT_TYPE_LABELS[ro.paymentType]}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={ro.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-steel-100">
                        <div
                          className="h-full bg-steel-600"
                          style={{ width: `${ro.percentComplete}%` }}
                        />
                      </div>
                      <span className="text-xs text-steel-500">{ro.percentComplete}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium">{formatCurrency(total)}</td>
                  <td className="px-4 py-3 text-steel-500">{ro.creatorName}</td>
                  <td
                    className="px-4 py-3 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Link to={`/repair-orders/${ro.id}`}>
                      <Button size="sm" variant="secondary">
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                    </Link>
                    {canWrite && ro.status !== 'delivered' && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={remove.isPending}
                        onClick={() => {
                          if (confirm(`Delete repair order ${ro.roNumber}?`)) {
                            remove.mutate(ro.id)
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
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
