import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  deleteRepairOrder,
  getRepairOrder,
  issueGatePass,
  listTechnicians,
  updateJobStatus,
  updateRepairOrder,
} from '@/shared/api/workshopApi'
import {
  createInvoiceFromRepairOrder,
  emailInvoice,
  issuePart,
  listParts,
} from '@/shared/api/adminApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Badge } from '@/shared/components/ui/Badge'
import { Button } from '@/shared/components/ui/Button'
import { Select } from '@/shared/components/ui/Select'
import { Input } from '@/shared/components/ui/Input'
import { StatusBadge } from '@/shared/components/StatusBadge'
import {
  JOB_STATUS_LABELS,
  PAYMENT_TYPE_LABELS,
  type JobCardStatus,
} from '@/shared/types'
import { SERVICE_TYPE_OPTIONS } from '@/shared/data/formOptions'
import { calcLinesTotal, formatCurrency, formatDateTime, fullName } from '@/shared/utils/format'
import { useAuthStore } from '@/shared/stores/authStore'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { MediaAttachments } from '@/shared/components/media/MediaAttachments'
import { useEffect, useState } from 'react'

const STATUSES = Object.keys(JOB_STATUS_LABELS) as JobCardStatus[]

export function RepairOrderDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)!
  const { can } = usePermissions()
  const qc = useQueryClient()
  const [gatePass, setGatePass] = useState(false)
  const [gatePassIssuedAt, setGatePassIssuedAt] = useState<string | null>(null)
  const [gatePassIssuedBy, setGatePassIssuedBy] = useState<string | null>(null)
  const [issueMessage, setIssueMessage] = useState<string | null>(null)
  const [issueError, setIssueError] = useState<string | null>(null)

  const [fromInventory, setFromInventory] = useState(true)
  const [sparePartId, setSparePartId] = useState('')
  const [partNumber, setPartNumber] = useState('')
  const [partName, setPartName] = useState('')
  const [qty, setQty] = useState('1')
  const [unitCost, setUnitCost] = useState('')

  const { data, isLoading, error } = useQuery({
    queryKey: ['repair-order', id],
    queryFn: () => getRepairOrder(id),
    enabled: !!id,
  })
  const { data: technicians = [] } = useQuery({
    queryKey: ['technicians'],
    queryFn: () => listTechnicians(),
  })
  const { data: inventoryParts = [] } = useQuery({
    queryKey: ['parts'],
    queryFn: listParts,
    enabled: can('parts:read'),
  })

  useEffect(() => {
    if (data?.repairOrder.gatePassIssuedAt) {
      setGatePassIssuedAt(data.repairOrder.gatePassIssuedAt)
      setGatePassIssuedBy(data.repairOrder.gatePassIssuedBy ?? null)
    }
  }, [data?.repairOrder.gatePassIssuedAt, data?.repairOrder.gatePassIssuedBy])

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['repair-order', id] })
    qc.invalidateQueries({ queryKey: ['repair-orders'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    qc.invalidateQueries({ queryKey: ['technicians'] })
    qc.invalidateQueries({ queryKey: ['parts'] })
    qc.invalidateQueries({ queryKey: ['reports', 'operations'] })
  }

  const removeRo = useMutation({
    mutationFn: () => deleteRepairOrder(id),
    onSuccess: () => {
      invalidate()
      navigate('/repair-orders')
    },
  })

  const statusMutation = useMutation({
    mutationFn: (status: JobCardStatus) => updateJobStatus(id, status),
    onSuccess: invalidate,
  })

  const techMutation = useMutation({
    mutationFn: (technicianIds: string[]) => updateRepairOrder(id, { technicianIds }),
    onSuccess: invalidate,
  })

  const issueMutation = useMutation({
    mutationFn: () =>
      issuePart({
        repairOrderId: id,
        fromInventory,
        sparePartId: fromInventory && sparePartId ? sparePartId : undefined,
        partNumber: partNumber.trim(),
        partName: partName.trim(),
        qty: Number.parseFloat(qty),
        unitCost: Number.parseFloat(unitCost),
      }),
    onSuccess: (result) => {
      setIssueError(null)
      setIssueMessage(
        result.lowStockWarning
          ? `Part issued. ${result.lowStockWarning}`
          : 'Part issued to this repair order.',
      )
      setSparePartId('')
      setPartNumber('')
      setPartName('')
      setQty('1')
      setUnitCost('')
      invalidate()
    },
    onError: (err: Error) => {
      setIssueMessage(null)
      setIssueError(err.message)
    },
  })

  const invoiceMutation = useMutation({
    mutationFn: () => createInvoiceFromRepairOrder(id, { email: true }),
    onSuccess: (inv) => {
      invalidate()
      qc.invalidateQueries({ queryKey: ['invoices'] })
      navigate(`/accounting`)
      // keep user informed via accounting page banner path; also soft notice
      window.setTimeout(() => {
        if (inv.emailStatus === 'sent') {
          alert(`Invoice ${inv.invoiceNumber} created and emailed to ${inv.emailTo || 'customer'}`)
        } else {
          alert(`Invoice ${inv.invoiceNumber} created`)
        }
      }, 50)
    },
  })

  const emailInvMutation = useMutation({
    mutationFn: (invoiceId: string) => emailInvoice(invoiceId),
    onSuccess: (res) => {
      invalidate()
      qc.invalidateQueries({ queryKey: ['invoices'] })
      alert(res.message)
    },
    onError: (err: Error) => alert(err.message),
  })

  const gatePassMutation = useMutation({
    mutationFn: () => issueGatePass(id),
    onSuccess: (res) => {
      setGatePassIssuedAt(res.issuedAt)
      setGatePassIssuedBy(res.issuedBy)
      invalidate()
      setGatePass(true)
    },
  })

  if (isLoading) return <p className="text-sm text-steel-500">Loading job card…</p>
  if (error || !data) {
    return <p className="text-sm text-danger-500">{(error as Error)?.message ?? 'Not found'}</p>
  }

  const { repairOrder: ro, customer, vehicle, history, openWip, duplicateWarnings, linkedInvoices } =
    data
  const totals = calcLinesTotal(ro.laborLines, ro.partLines, ro.discountPercent)
  const hasBillableInvoice = linkedInvoices.some(
    (inv) => inv.status !== 'void' && inv.status !== 'draft',
  )
  const showCreateInvoice =
    can('accounting:write') &&
    !hasBillableInvoice &&
    (ro.status === 'ready_for_delivery' || ro.status === 'delivered')

  const onInventorySelect = (partId: string) => {
    setSparePartId(partId)
    const part = inventoryParts.find((p) => p.id === partId)
    if (part) {
      setPartNumber(part.partNumber)
      setPartName(part.name)
      setUnitCost(String(part.sellingPrice))
    }
  }

  return (
    <div>
      <PageHeader
        title={ro.roNumber}
        subtitle={`Created by ${ro.creatorName} · Advisor ${ro.advisorName}`}
        actions={
          <>
            {showCreateInvoice && (
              <Button
                variant="secondary"
                disabled={invoiceMutation.isPending}
                onClick={() => invoiceMutation.mutate()}
              >
                {invoiceMutation.isPending ? 'Creating…' : 'Create & email invoice'}
              </Button>
            )}
            {can('accounting:write') &&
              linkedInvoices[0] &&
              linkedInvoices[0].status !== 'void' && (
                <Button
                  variant="secondary"
                  disabled={emailInvMutation.isPending}
                  onClick={() => emailInvMutation.mutate(linkedInvoices[0].id)}
                >
                  {emailInvMutation.isPending ? 'Sending…' : 'Email invoice'}
                </Button>
              )}
            <Button
              variant="secondary"
              onClick={() => {
                if (!gatePassIssuedAt && can('repair_orders:write')) {
                  gatePassMutation.mutate()
                } else {
                  setGatePass(true)
                }
              }}
              disabled={gatePassMutation.isPending}
            >
              Gate pass
            </Button>
            <Link to={`/inspections/new?repairOrderId=${ro.id}`}>
              <Button variant="secondary">Inspection</Button>
            </Link>
            <Select
              className="w-52"
              value={ro.status}
              options={STATUSES.map((s) => ({ value: s, label: JOB_STATUS_LABELS[s] }))}
              onChange={(e) => statusMutation.mutate(e.target.value as JobCardStatus)}
            />
          </>
        }
      />

      {openWip.length > 0 && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <strong>WIP popup:</strong> Same vehicle has unfinished RO(s):{' '}
          {openWip.map((w) => w.roNumber).join(', ')}
        </div>
      )}

      <div className="mb-4">
        <MediaAttachments
          entityType="repair_order"
          entityId={ro.id}
          label="Check-in / handover photos (optional)"
          compact
        />
      </div>

      {duplicateWarnings.length > 0 && (
        <div className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <strong>Duplicate repair warning:</strong>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {duplicateWarnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {linkedInvoices.length > 0 && (
        <div className="mb-4 rounded-md border border-steel-200 bg-steel-50 px-4 py-3 text-sm">
          Linked invoice(s):{' '}
          {linkedInvoices.map((inv) => (
            <Badge key={inv.id} tone="slate" className="ml-1">
              {inv.invoiceNumber} ({inv.status})
            </Badge>
          ))}
          {can('accounting:read') && (
            <Link to="/accounting" className="ml-2 text-sm font-medium hover:underline">
              View accounting
            </Link>
          )}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusBadge status={ro.status} />
        {ro.customerWaiting && <Badge tone="orange">Customer waiting</Badge>}
        <Badge tone="slate">{PAYMENT_TYPE_LABELS[ro.paymentType]}</Badge>
        <Badge tone="blue">{ro.percentComplete}% complete</Badge>
        {ro.priority && ro.priority !== 'normal' && (
          <Badge tone={ro.priority === 'urgent' || ro.priority === 'high' ? 'red' : 'slate'}>
            {ro.priority} priority
          </Badge>
        )}
        {ro.serviceType && (
          <Badge tone="slate">
            {SERVICE_TYPE_OPTIONS.find((o) => o.value === ro.serviceType)?.label ?? ro.serviceType}
          </Badge>
        )}
        {ro.isWarranty && <Badge tone="green">Warranty</Badge>}
        {ro.isBackJob && <Badge tone="amber">Back job</Badge>}
        {ro.gatePassIssuedAt && <Badge tone="green">Gate pass issued</Badge>}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="Customer & vehicle">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-steel-500">Customer</dt>
              <dd>
                {customer ? (
                  <Link to={`/customers/${customer.id}`} className="font-medium hover:underline">
                    {fullName(customer.firstName, customer.secondName)}
                  </Link>
                ) : (
                  '—'
                )}
                <p className="text-xs text-steel-500">{customer?.mobile}</p>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-steel-500">Vehicle</dt>
              <dd>
                {vehicle ? (
                  <Link to={`/vehicles/${vehicle.id}`} className="font-medium hover:underline">
                    {vehicle.manufacturer} {vehicle.model} · {vehicle.plateNumber}
                  </Link>
                ) : (
                  '—'
                )}
                <p className="font-mono text-xs text-steel-500">{vehicle?.chassis}</p>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-steel-500">Complaints</dt>
              <dd>{ro.complaints || '—'}</dd>
            </div>
            {(ro.odometerIn != null || ro.bayNumber || ro.fuelLevel) && (
              <div>
                <dt className="text-xs text-steel-500">Check-in</dt>
                <dd className="text-steel-800">
                  {ro.odometerIn != null && <span className="mr-2">{ro.odometerIn.toLocaleString()} km</span>}
                  {ro.bayNumber && <span className="mr-2">Bay {ro.bayNumber}</span>}
                  {ro.fuelLevel && <span>Fuel {ro.fuelLevel}</span>}
                </dd>
              </div>
            )}
            {ro.promisedDeliveryAt && (
              <div>
                <dt className="text-xs text-steel-500">Promised delivery</dt>
                <dd>{formatDateTime(ro.promisedDeliveryAt)}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-steel-500">Updated</dt>
              <dd>{formatDateTime(ro.updatedAt)}</dd>
            </div>
            {vehicle?.preferences?.length ? (
              <div>
                <dt className="text-xs text-steel-500">Vehicle preferences</dt>
                <dd className="flex flex-wrap gap-1">
                  {vehicle.preferences.map((p) => (
                    <Badge key={p} tone="amber">
                      {p}
                    </Badge>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>
        </Card>

        <Card title="Labor & parts" className="xl:col-span-2">
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-steel-500 uppercase">Labor</h3>
          <table className="mb-4 min-w-full text-sm">
            <tbody className="divide-y divide-steel-100">
              {ro.laborLines.map((l) => (
                <tr key={l.id}>
                  <td className="py-2">{l.description}</td>
                  <td className="py-2 text-steel-500">
                    {l.hours}h × {formatCurrency(l.rate)}
                  </td>
                  <td className="py-2 text-right font-medium">{formatCurrency(l.amount)}</td>
                </tr>
              ))}
              {ro.laborLines.length === 0 && (
                <tr>
                  <td className="py-2 text-steel-500">No labor lines</td>
                </tr>
              )}
            </tbody>
          </table>

          <h3 className="mb-2 text-xs font-semibold tracking-wide text-steel-500 uppercase">Parts</h3>
          <table className="min-w-full text-sm">
            <tbody className="divide-y divide-steel-100">
              {ro.partLines.map((p) => (
                <tr key={p.id}>
                  <td className="py-2">
                    <span className="font-mono text-xs">{p.partNumber}</span>
                    <p>{p.partName}</p>
                  </td>
                  <td className="py-2 text-steel-500">
                    {p.qty} × {formatCurrency(p.unitPrice)}
                  </td>
                  <td className="py-2 text-right font-medium">{formatCurrency(p.amount)}</td>
                </tr>
              ))}
              {ro.partLines.length === 0 && (
                <tr>
                  <td className="py-2 text-steel-500">No parts lines</td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="mt-4 flex flex-wrap gap-6 border-t border-steel-100 pt-4 text-sm">
            <div>
              <p className="text-steel-500">Subtotal</p>
              <p className="font-semibold">{formatCurrency(totals.subtotal)}</p>
            </div>
            <div>
              <p className="text-steel-500">Discount ({ro.discountPercent}%)</p>
              <p className="font-semibold">{formatCurrency(totals.discount)}</p>
            </div>
            <div>
              <p className="text-steel-500">Total</p>
              <p className="text-lg font-semibold">{formatCurrency(totals.total)}</p>
            </div>
          </div>
        </Card>
      </div>

      {can('parts:write') && (
        <Card title="Issue parts" className="mt-4">
          <p className="mb-3 text-xs text-steel-500">
            Issue from inventory (deducts stock) or direct issue without stock movement.
          </p>
          <label className="mb-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={fromInventory}
              onChange={(e) => setFromInventory(e.target.checked)}
            />
            From inventory
          </label>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {fromInventory && can('parts:read') && (
              <Select
                label="Spare part"
                value={sparePartId}
                options={[
                  { value: '', label: 'Select part…' },
                  ...inventoryParts.map((p) => ({
                    value: p.id,
                    label: `${p.partNumber} · ${p.name} (${p.quantity} in stock)`,
                  })),
                ]}
                onChange={(e) => onInventorySelect(e.target.value)}
              />
            )}
            <Input
              label="Part number"
              value={partNumber}
              onChange={(e) => setPartNumber(e.target.value)}
            />
            <Input label="Part name" value={partName} onChange={(e) => setPartName(e.target.value)} />
            <Input
              label="Qty"
              type="number"
              min={0.01}
              step="any"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
            <Input
              label="Unit cost"
              type="number"
              min={0}
              step="any"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
            />
          </div>
          {issueMessage && (
            <p className="mt-3 text-sm text-green-800">{issueMessage}</p>
          )}
          {issueError && <p className="mt-3 text-sm text-danger-500">{issueError}</p>}
          <div className="mt-4">
            <Button
              disabled={issueMutation.isPending || !partNumber.trim() || !partName.trim()}
              onClick={() => issueMutation.mutate()}
            >
              {issueMutation.isPending ? 'Issuing…' : 'Issue part'}
            </Button>
          </div>
        </Card>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Technician assignment">
          <p className="mb-3 text-xs text-steel-500">
            Assign technicians, then track start/end via status changes. Idle vs working is reflected
            on the Mechanic Availability dashboard.
          </p>
          <div className="space-y-2">
            {technicians.map((t) => {
              const checked = ro.technicianIds.includes(t.id)
              return (
                <label
                  key={t.id}
                  className="flex items-center justify-between rounded-md border border-steel-100 px-3 py-2 text-sm"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...ro.technicianIds, t.id]
                          : ro.technicianIds.filter((tid) => tid !== t.id)
                        techMutation.mutate(next)
                      }}
                    />
                    <span>
                      <span className="font-medium">{t.name}</span>
                      <span className="block text-xs text-steel-500">{t.specialty}</span>
                    </span>
                  </span>
                  <Badge tone={t.status === 'working' ? 'blue' : t.status === 'idle' ? 'green' : 'slate'}>
                    {t.status}
                  </Badge>
                </label>
              )
            })}
          </div>
        </Card>

        <Card title="Vehicle history (previous jobs)">
          {history.length === 0 ? (
            <p className="text-sm text-steel-500">No prior job cards for this vehicle.</p>
          ) : (
            <ul className="divide-y divide-steel-100">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between py-2 text-sm">
                  <Link to={`/repair-orders/${h.id}`} className="font-mono hover:underline">
                    {h.roNumber}
                  </Link>
                  <StatusBadge status={h.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {can('repair_orders:write') && ro.status !== 'delivered' && (
        <div className="mt-8">
          <Button
            variant="danger"
            disabled={removeRo.isPending}
            onClick={() => {
              if (confirm(`Delete repair order ${ro.roNumber}?`)) removeRo.mutate()
            }}
          >
            Delete repair order
          </Button>
        </div>
      )}

      {gatePass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-steel-950/50 p-4 print:relative print:inset-auto print:bg-white print:p-0">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl print:shadow-none">
            <h3 className="text-lg font-semibold">Gate Pass</h3>
            <p className="mt-1 text-sm text-steel-500">Print / release vehicle</p>
            <div className="mt-4 space-y-2 rounded-md border border-steel-200 p-4 text-sm">
              <p>
                <strong>RO:</strong> {ro.roNumber}
              </p>
              <p>
                <strong>Customer:</strong>{' '}
                {customer ? fullName(customer.firstName, customer.secondName) : '—'}
              </p>
              <p>
                <strong>Vehicle:</strong> {vehicle?.plateNumber} · {vehicle?.manufacturer}{' '}
                {vehicle?.model}
              </p>
              <p>
                <strong>Chassis:</strong> {vehicle?.chassis}
              </p>
              <p>
                <strong>Issued by:</strong> {gatePassIssuedBy ?? user.name}
              </p>
              <p>
                <strong>Issued at:</strong>{' '}
                {formatDateTime(gatePassIssuedAt ?? new Date().toISOString())}
              </p>
            </div>
            <div className="mt-4 flex justify-end gap-2 print:hidden">
              <Button variant="secondary" onClick={() => setGatePass(false)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>Print</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
