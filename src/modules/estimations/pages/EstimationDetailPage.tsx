import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Pencil } from 'lucide-react'
import {
  approveEstimation,
  deleteEstimation,
  denyEstimation,
  getEstimation,
} from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useAuthStore } from '@/shared/stores/authStore'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { calcLinesTotal, formatCurrency, formatDate, fullName } from '@/shared/utils/format'
import { useState } from 'react'

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-steel-500 uppercase">{label}</p>
      <p className="mt-1 text-sm break-words text-steel-900">
        {value === null || value === undefined || value === '' ? '—' : value}
      </p>
    </div>
  )
}

export function EstimationDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)!
  const { can } = usePermissions()
  const canWrite = can('estimations:write')
  const { getCustomer, getVehicle } = useCustomerVehicleMaps()
  const [message, setMessage] = useState('')

  const { data: est, isLoading, error } = useQuery({
    queryKey: ['estimation', id],
    queryFn: () => getEstimation(id),
    enabled: Boolean(id),
  })

  const approve = useMutation({
    mutationFn: () => approveEstimation(id, user),
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['estimations'] })
      void qc.invalidateQueries({ queryKey: ['estimation', id] })
      void qc.invalidateQueries({ queryKey: ['repair-orders'] })
      navigate(`/repair-orders/${result.repairOrder.id}`)
    },
    onError: (e) => setMessage(getApiErrorMessage(e)),
  })

  const deny = useMutation({
    mutationFn: () => denyEstimation(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['estimations'] })
      void qc.invalidateQueries({ queryKey: ['estimation', id] })
      setMessage('Estimation denied.')
    },
    onError: (e) => setMessage(getApiErrorMessage(e)),
  })

  const removeEst = useMutation({
    mutationFn: () => deleteEstimation(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['estimations'] })
      navigate('/estimations')
    },
    onError: (e) => setMessage(getApiErrorMessage(e)),
  })

  if (isLoading) return <p className="text-sm text-steel-500">Loading estimation…</p>
  if (error || !est) {
    return (
      <div>
        <p className="text-sm text-danger-500">
          {getApiErrorMessage(error, 'Estimation not found')}
        </p>
        <Link to="/estimations" className="mt-3 inline-block text-sm underline">
          Back to list
        </Link>
      </div>
    )
  }

  const c = getCustomer(est.customerId)
  const v = getVehicle(est.vehicleId)
  const { subtotal, discount, total } = calcLinesTotal(
    est.laborLines,
    est.partLines,
    est.discountPercent,
  )
  const editable = est.status !== 'approved' && est.status !== 'denied'
  const canAct = canWrite && (est.status === 'sent' || est.status === 'draft')

  return (
    <div>
      <PageHeader
        title={est.estimationNumber}
        subtitle={`${est.creatorName} · ${formatDate(est.createdAt)}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/estimations')}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            {canWrite && editable && (
              <Button onClick={() => navigate(`/estimations/${est.id}/edit`)}>
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            )}
          </>
        }
      />

      {message && <p className="mb-3 text-sm text-steel-800">{message}</p>}

      <div className="mb-4">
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
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Customer & vehicle">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Customer"
              value={c ? fullName(c.firstName, c.secondName) : est.customerId}
            />
            <Field
              label="Vehicle"
              value={v ? `${v.plateNumber} · ${v.manufacturer} ${v.model}` : est.vehicleId}
            />
            <Field label="Valid until" value={est.validUntil} />
            <Field label="Tax %" value={est.taxPercent} />
            <Field
              label="Shared via"
              value={est.sharedVia?.length ? est.sharedVia.join(', ') : '—'}
            />
          </div>
        </Card>

        <Card title="Totals">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Subtotal" value={formatCurrency(subtotal)} />
            <Field label="Discount" value={`${est.discountPercent}% (${formatCurrency(discount)})`} />
            <Field label="Total" value={formatCurrency(total)} />
          </div>
        </Card>

        <Card title="Labor lines" className="lg:col-span-2">
          <ul className="divide-y divide-steel-100 text-sm">
            {est.laborLines.map((l) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{l.description}</span>
                <span className="text-steel-600">
                  {l.hours}h × {formatCurrency(l.rate)} = {formatCurrency(l.amount)}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Part lines" className="lg:col-span-2">
          <ul className="divide-y divide-steel-100 text-sm">
            {est.partLines.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  {p.partNumber} · {p.partName}
                </span>
                <span className="text-steel-600">
                  {p.qty} × {formatCurrency(p.unitPrice)} = {formatCurrency(p.amount)}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Customer notes">
          <p className="text-sm whitespace-pre-wrap text-steel-800">{est.customerNotes || '—'}</p>
        </Card>
        <Card title="Internal notes">
          <p className="text-sm whitespace-pre-wrap text-steel-800">{est.internalNotes || '—'}</p>
        </Card>
      </div>

      {canAct && (
        <div className="mt-6 flex flex-wrap gap-2">
          <Button disabled={approve.isPending} onClick={() => approve.mutate()}>
            Approve → RO
          </Button>
          <Button
            variant="secondary"
            disabled={deny.isPending}
            onClick={() => {
              if (confirm('Deny this estimation?')) deny.mutate()
            }}
          >
            Deny
          </Button>
          <Button
            variant="danger"
            disabled={removeEst.isPending}
            onClick={() => {
              if (confirm('Delete this estimation?')) removeEst.mutate()
            }}
          >
            Delete
          </Button>
        </div>
      )}
    </div>
  )
}
