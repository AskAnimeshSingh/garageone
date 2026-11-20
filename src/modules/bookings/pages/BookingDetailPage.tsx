import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Pencil } from 'lucide-react'
import { convertBookingToRo, deleteBooking, getBooking } from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { useAuthStore } from '@/shared/stores/authStore'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { fullName, formatDate } from '@/shared/utils/format'
import { useState } from 'react'

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-steel-500 uppercase">{label}</p>
      <p className="mt-1 text-sm break-words text-steel-900">{value || '—'}</p>
    </div>
  )
}

export function BookingDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)!
  const { can } = usePermissions()
  const canWrite = can('bookings:write')
  const { getCustomer, getVehicle } = useCustomerVehicleMaps()
  const [message, setMessage] = useState('')

  const { data: b, isLoading, error } = useQuery({
    queryKey: ['booking', id],
    queryFn: () => getBooking(id),
    enabled: Boolean(id),
  })

  const remove = useMutation({
    mutationFn: () => deleteBooking(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['bookings'] })
      navigate('/bookings')
    },
    onError: (e) => setMessage(getApiErrorMessage(e)),
  })

  const convert = useMutation({
    mutationFn: () =>
      convertBookingToRo(id, {
        paymentType: 'cash',
        customerWaiting: false,
        creator: user,
      }),
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['bookings'] })
      void qc.invalidateQueries({ queryKey: ['booking', id] })
      void qc.invalidateQueries({ queryKey: ['repair-orders'] })
      const wip =
        result.wipWarnings.length > 0
          ? ` WIP: ${result.wipWarnings.map((w) => w.roNumber).join(', ')} still open.`
          : ''
      setMessage(`Converted to ${result.repairOrder.roNumber}.${wip}`)
      navigate(`/repair-orders/${result.repairOrder.id}`)
    },
    onError: (e) => setMessage(getApiErrorMessage(e)),
  })

  if (isLoading) return <p className="text-sm text-steel-500">Loading booking…</p>
  if (error || !b) {
    return (
      <div>
        <p className="text-sm text-danger-500">
          {getApiErrorMessage(error, 'Booking not found')}
        </p>
        <Link to="/bookings" className="mt-3 inline-block text-sm underline">
          Back to list
        </Link>
      </div>
    )
  }

  const c = getCustomer(b.customerId)
  const v = getVehicle(b.vehicleId)
  const editable = b.status !== 'converted' && b.status !== 'cancelled'

  return (
    <div>
      <PageHeader
        title={b.bookingNumber}
        subtitle={`${b.date} · ${b.time} · ${b.advisorName}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/bookings')}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            {canWrite && editable && (
              <Button onClick={() => navigate(`/bookings/${b.id}/edit`)}>
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            )}
          </>
        }
      />

      {message && (
        <p className="mb-3 text-sm text-steel-800">{message}</p>
      )}

      <div className="mb-4">
        <Badge
          tone={
            b.status === 'converted'
              ? 'green'
              : b.status === 'confirmed'
                ? 'blue'
                : b.status === 'cancelled' || b.status === 'no_show'
                  ? 'red'
                  : 'slate'
          }
        >
          {b.status}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Customer & vehicle">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Customer"
              value={
                c
                  ? `${fullName(c.firstName, c.secondName)} · ${c.mobile}`
                  : b.customerId
              }
            />
            <Field
              label="Vehicle"
              value={
                v
                  ? `${v.plateNumber} · ${v.manufacturer} ${v.model}`
                  : b.vehicleId
              }
            />
            <Field label="Contact phone" value={b.contactPhone} />
            <Field label="Odometer" value={b.odometerKm} />
          </div>
        </Card>

        <Card title="Schedule">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" value={b.date} />
            <Field label="Time" value={b.time} />
            <Field label="Advisor" value={b.advisorName} />
            <Field label="Bay" value={b.bayNumber} />
            <Field label="Service type" value={b.serviceType} />
            <Field label="Priority" value={b.priority} />
            <Field label="Source" value={b.source} />
            <Field label="Est. duration (min)" value={b.estimatedDurationMin} />
            <Field
              label="Created"
              value={b.createdAt ? formatDate(b.createdAt) : '—'}
            />
          </div>
        </Card>

        <Card title="Notes" className="lg:col-span-2">
          <p className="text-sm whitespace-pre-wrap text-steel-800">
            {b.notes || '—'}
          </p>
        </Card>
      </div>

      {canWrite && editable && (
        <div className="mt-6 flex flex-wrap gap-2">
          <Link to={`/repair-orders/new?bookingId=${b.id}`}>
            <Button variant="secondary">Prefill RO</Button>
          </Link>
          <Button
            variant="accent"
            disabled={convert.isPending}
            onClick={() => {
              if (
                confirm(
                  'Confirm customer is inside the workshop and convert this booking to a Repair Order?',
                )
              ) {
                convert.mutate()
              }
            }}
          >
            Convert → RO
          </Button>
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() => {
              if (confirm('Cancel this booking?')) remove.mutate()
            }}
          >
            Cancel booking
          </Button>
        </div>
      )}
    </div>
  )
}
