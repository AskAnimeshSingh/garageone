import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Pencil } from 'lucide-react'
import { deleteEmployee, getEmployee } from '@/shared/api/adminApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { MediaAttachments } from '@/shared/components/media/MediaAttachments'
import { formatCurrency, formatDate } from '@/shared/utils/format'

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-steel-500 uppercase">{label}</p>
      <p className="mt-1 text-sm break-words text-steel-900">{value || '—'}</p>
    </div>
  )
}

export function EmployeeDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { can } = usePermissions()
  const canWrite = can('hr:write')
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: () => deleteEmployee(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      navigate('/hr')
    },
  })

  const { data: e, isLoading, error } = useQuery({
    queryKey: ['employee', id],
    queryFn: () => getEmployee(id),
    enabled: Boolean(id),
  })

  if (isLoading) return <p className="text-sm text-steel-500">Loading employee…</p>
  if (error || !e) {
    return (
      <div>
        <p className="text-sm text-danger-500">
          {getApiErrorMessage(error, 'Employee not found')}
        </p>
        <Link to="/hr" className="mt-3 inline-block text-sm underline">
          Back to HR
        </Link>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={e.name}
        subtitle={`${e.employeeNumber} · ${e.role}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/hr')}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            {canWrite && (
              <Button onClick={() => navigate(`/hr/employees/${e.id}/edit`)}>
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            )}
          </>
        }
      />

      <div className="mb-4">
        <Badge tone={e.isActive ? 'green' : 'slate'}>
          {e.isActive ? 'Active' : 'Inactive'}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Profile">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Department" value={e.department} />
            <Field label="Employment type" value={e.employmentType} />
            <Field label="Joining date" value={e.joiningDate} />
            <Field label="Phone" value={e.phone} />
            <Field label="Email" value={e.email} />
            <Field label="National ID" value={e.nationalId} />
          </div>
        </Card>

        <Card title="Compliance & pay">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Visa expiry" value={e.visaExpiry ? formatDate(e.visaExpiry) : '—'} />
            <Field
              label="License expiry"
              value={e.licenseExpiry ? formatDate(e.licenseExpiry) : '—'}
            />
            <Field label="Base salary" value={formatCurrency(e.baseSalary ?? 0)} />
            <Field label="Bank IBAN" value={e.bankIban} />
            <Field label="Emergency contact" value={e.emergencyContact} />
            <Field label="Skills" value={e.skills?.join(', ')} />
          </div>
        </Card>

        <Card title="Documents" className="lg:col-span-2">
          <MediaAttachments
            entityType="employee"
            entityId={e.id}
            label="Employee documents (visa, license, contracts)"
          />
        </Card>
      </div>

      {canWrite && e.isActive && (
        <div className="mt-6">
          <Button
            variant="danger"
            disabled={remove.isPending}
            onClick={() => {
              if (confirm(`Deactivate employee ${e.name}?`)) remove.mutate()
            }}
          >
            Deactivate employee
          </Button>
        </div>
      )}
    </div>
  )
}
