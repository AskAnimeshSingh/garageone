import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Pencil } from 'lucide-react'
import { deleteInspection, getInspection } from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { useCustomerVehicleMaps } from '@/shared/hooks/useCustomerVehicleMaps'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { MediaAttachments } from '@/shared/components/media/MediaAttachments'
import { formatDate, fullName } from '@/shared/utils/format'

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-steel-500 uppercase">{label}</p>
      <p className="mt-1 text-sm break-words text-steel-900">{value || '—'}</p>
    </div>
  )
}

export function InspectionDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { can } = usePermissions()
  const canWrite = can('inspections:write')
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: () => deleteInspection(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['inspections'] })
      navigate('/inspections')
    },
  })
  const { getCustomer, getVehicle } = useCustomerVehicleMaps()

  const { data: ins, isLoading, error } = useQuery({
    queryKey: ['inspection', id],
    queryFn: () => getInspection(id),
    enabled: Boolean(id),
  })

  if (isLoading) return <p className="text-sm text-steel-500">Loading inspection…</p>
  if (error || !ins) {
    return (
      <div>
        <p className="text-sm text-danger-500">
          {getApiErrorMessage(error, 'Inspection not found')}
        </p>
        <Link to="/inspections" className="mt-3 inline-block text-sm underline">
          Back to list
        </Link>
      </div>
    )
  }

  const c = getCustomer(ins.customerId)
  const v = getVehicle(ins.vehicleId)

  return (
    <div>
      <PageHeader
        title={ins.inspectionNumber}
        subtitle={`By ${ins.creatorName} · ${formatDate(ins.createdAt)}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/inspections')}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            {canWrite && (
              <Button onClick={() => navigate(`/inspections/${ins.id}/edit`)}>
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            )}
          </>
        }
      />

      <div className="mb-4">
        <Badge tone={ins.signed ? 'green' : 'amber'}>
          {ins.signed ? 'Signed' : 'Awaiting signature'}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Header">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Customer"
              value={c ? fullName(c.firstName, c.secondName) : ins.customerId}
            />
            <Field
              label="Vehicle"
              value={v ? `${v.plateNumber} · ${v.model}` : ins.vehicleId}
            />
            <Field label="Repair order" value={ins.repairOrderId} />
            <Field label="Odometer (km)" value={ins.odometerKm} />
            <Field label="Fuel level" value={ins.fuelLevel} />
            <Field
              label="Shared via"
              value={ins.sharedVia?.length ? ins.sharedVia.join(', ') : '—'}
            />
          </div>
        </Card>

        <Card title="Complaints & media">
          <p className="mb-3 text-sm whitespace-pre-wrap text-steel-800">
            {ins.complaints || '—'}
          </p>
          {ins.mediaNotes && (
            <p className="mb-3 text-sm text-steel-600">Media notes: {ins.mediaNotes}</p>
          )}
          <MediaAttachments
            entityType="inspection"
            entityId={ins.id}
            label="Attachments"
            compact
          />
        </Card>

        <Card title="Inspection items" className="lg:col-span-2">
          <ul className="flex flex-wrap gap-2">
            {ins.items.map((item) => (
              <Badge
                key={item.id}
                tone={
                  item.level === 'required_replace'
                    ? 'red'
                    : item.level === 'replace_next_time'
                      ? 'orange'
                      : 'green'
                }
              >
                {item.area}: {item.level.replaceAll('_', ' ')}
                {item.comments ? ` — ${item.comments}` : ''}
              </Badge>
            ))}
          </ul>
        </Card>
      </div>

      {canWrite && (
        <div className="mt-6">
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() => {
              if (confirm('Delete this inspection report?')) remove.mutate()
            }}
          >
            Delete inspection
          </Button>
        </div>
      )}
    </div>
  )
}
