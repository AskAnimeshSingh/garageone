import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Pencil } from 'lucide-react'
import {
  deactivateTechnician,
  getTechnician,
  updateTechnician,
} from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { MediaAttachments } from '@/shared/components/media/MediaAttachments'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { formatCurrency, formatDate } from '@/shared/utils/format'

function Field({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-steel-500 uppercase">{label}</p>
      <p className="mt-1 text-sm text-steel-900 break-words">{value || '—'}</p>
    </div>
  )
}

function VerifiedBadge({ ok, label }: { ok?: boolean; label: string }) {
  return <Badge tone={ok ? 'green' : 'amber'}>{label}: {ok ? 'Verified' : 'Pending'}</Badge>
}

export function TechnicianDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { can } = usePermissions()
  const canWrite = can('technicians:write')
  const qc = useQueryClient()
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  const { data: t, isLoading, error: loadError } = useQuery({
    queryKey: ['technician', id],
    queryFn: () => getTechnician(id),
    enabled: Boolean(id),
  })

  const deactivateMut = useMutation({
    mutationFn: () => deactivateTechnician(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['technicians'] })
      void qc.invalidateQueries({ queryKey: ['technician', id] })
      setMsg('Technician deactivated')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const verifyMut = useMutation({
    mutationFn: (patch: {
      idVerified?: boolean
      licenseVerified?: boolean
      docsVerified?: boolean
    }) => updateTechnician(id, patch),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['technician', id] })
      void qc.invalidateQueries({ queryKey: ['technicians'] })
      setMsg('Verification updated')
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  if (isLoading) return <p className="text-sm text-steel-500">Loading mechanic profile…</p>
  if (loadError || !t) {
    return (
      <div>
        <p className="text-sm text-danger-500">
          {getApiErrorMessage(loadError, 'Mechanic not found')}
        </p>
        <Link to="/technicians" className="mt-3 inline-block text-sm underline">
          Back to list
        </Link>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={t.name}
        subtitle={`${t.specialty} · ${t.level || 'mid'} · Workshop floor technician`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/technicians')}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            {canWrite && (
              <Button onClick={() => navigate(`/technicians/${t.id}/edit`)}>
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            )}
          </>
        }
      />

      {msg && <p className="mb-3 text-sm text-emerald-700">{msg}</p>}
      {error && <p className="mb-3 text-sm text-danger-500">{error}</p>}

      <div className="mb-4 flex flex-wrap gap-2">
        <Badge
          tone={
            t.status === 'working' ? 'blue' : t.status === 'idle' ? 'green' : 'slate'
          }
        >
          {t.status}
        </Badge>
        {t.isActive === false && <Badge tone="red">Inactive</Badge>}
        <VerifiedBadge ok={t.idVerified} label="ID" />
        <VerifiedBadge ok={t.licenseVerified} label="License" />
        <VerifiedBadge ok={t.docsVerified} label="Doc pack" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Profile">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" value={t.name} />
            <Field label="Specialty" value={t.specialty} />
            <Field label="Level" value={t.level} />
            <Field label="Bay status" value={t.status} />
            <Field label="Phone" value={t.phone} />
            <Field label="Email" value={t.email} />
            <Field label="Bay preference" value={t.bayPreference} />
            <Field label="Emergency contact" value={t.emergencyContact} />
            <Field
              label="Skills"
              value={(t.skills || []).length ? t.skills!.join(', ') : '—'}
            />
            <Field label="Certifications" value={t.certifications} />
          </div>
        </Card>

        <Card title="Experience & salary">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Experience" value={`${t.experienceYears ?? 0} years`} />
            <Field
              label="Joining date"
              value={t.joiningDate ? formatDate(t.joiningDate) : '—'}
            />
            <Field label="Base salary / month" value={formatCurrency(t.baseSalary || 0)} />
            <Field label="Hourly rate" value={formatCurrency(t.hourlyRate || 0)} />
            <Field label="Overtime rate" value={formatCurrency(t.overtimeRate || 0)} />
            <Field label="Linked HR employee" value={t.employeeId || 'Not linked'} />
          </div>
        </Card>

        <Card title="Identity document">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="ID type" value={t.idDocType} />
            <Field label="National ID" value={t.nationalId} />
            <Field label="Document number" value={t.idDocNumber} />
            <Field
              label="ID expiry"
              value={t.idDocExpiry ? formatDate(t.idDocExpiry) : '—'}
            />
            <Field
              label="Verified"
              value={
                t.idVerified
                  ? `Yes${t.idVerifiedAt ? ` · ${formatDate(t.idVerifiedAt)}` : ''}`
                  : 'No'
              }
            />
          </div>
          {canWrite && (
            <div className="mt-4">
              <Button
                size="sm"
                variant="secondary"
                disabled={verifyMut.isPending || t.idVerified}
                onClick={() => verifyMut.mutate({ idVerified: true })}
              >
                Mark ID verified
              </Button>
            </div>
          )}
        </Card>

        <Card title="License / trade permit">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="License number" value={t.licenseNumber} />
            <Field label="License type" value={t.licenseType} />
            <Field
              label="License expiry"
              value={t.licenseExpiry ? formatDate(t.licenseExpiry) : '—'}
            />
            <Field
              label="Verified"
              value={
                t.licenseVerified
                  ? `Yes${t.licenseVerifiedAt ? ` · ${formatDate(t.licenseVerifiedAt)}` : ''}`
                  : 'No'
              }
            />
          </div>
          {canWrite && (
            <div className="mt-4">
              <Button
                size="sm"
                variant="secondary"
                disabled={verifyMut.isPending || t.licenseVerified}
                onClick={() => verifyMut.mutate({ licenseVerified: true })}
              >
                Mark license verified
              </Button>
            </div>
          )}
        </Card>

        <Card title="Document pack">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Full pack verified"
              value={
                t.docsVerified
                  ? `Yes${t.docsVerifiedAt ? ` · ${formatDate(t.docsVerifiedAt)}` : ''}`
                  : 'No'
              }
            />
            <Field label="Docs notes" value={t.docsNotes} />
            <Field label="Internal notes" value={t.notes} />
          </div>
          {canWrite && (
            <div className="mt-4">
              <Button
                size="sm"
                variant="secondary"
                disabled={verifyMut.isPending || t.docsVerified}
                onClick={() => verifyMut.mutate({ docsVerified: true })}
              >
                Mark document pack verified
              </Button>
            </div>
          )}
        </Card>

        <Card title="Uploaded documents">
          <MediaAttachments
            entityType="technician"
            entityId={t.id}
            label="ID, license, certificates"
            readOnly={!canWrite}
          />
        </Card>
      </div>

      {canWrite && t.isActive !== false && (
        <div className="mt-6">
          <Button
            variant="danger"
            disabled={deactivateMut.isPending}
            onClick={() => {
              if (confirm(`Deactivate ${t.name} from the workshop roster?`)) {
                deactivateMut.mutate()
              }
            }}
          >
            Deactivate mechanic
          </Button>
        </div>
      )}
    </div>
  )
}
