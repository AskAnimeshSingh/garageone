import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Eye, Pencil } from 'lucide-react'
import { useForm } from 'react-hook-form'
import {
  createAttendance,
  createEmployee,
  createLeaveRequest,
  deleteEmployee,
  listAttendance,
  listEmployees,
  listLeaveRequests,
  updateLeaveRequest,
} from '@/shared/api/adminApi'
import { EMPLOYMENT_TYPE_OPTIONS, LEAVE_TYPE_OPTIONS } from '@/shared/data/formOptions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { formatDate } from '@/shared/utils/format'
import { getApiErrorMessage } from '@/shared/api/http'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { MediaAttachments } from '@/shared/components/media/MediaAttachments'
import { useState } from 'react'

export function HrPage() {
  const qc = useQueryClient()
  const { can } = usePermissions()
  const canWrite = can('hr:write')
  const [error, setError] = useState('')
  const [docsEmployeeId, setDocsEmployeeId] = useState<string | null>(null)

  const { data: employees = [] } = useQuery({ queryKey: ['employees'], queryFn: listEmployees })
  const { data: attendance = [] } = useQuery({ queryKey: ['attendance'], queryFn: listAttendance })
  const { data: leave = [] } = useQuery({ queryKey: ['leave-requests'], queryFn: listLeaveRequests })

  const employeeOptions = [
    { value: '', label: 'Select employee' },
    ...employees.map((e) => ({ value: e.id, label: `${e.employeeNumber} — ${e.name}` })),
  ]

  const empForm = useForm({
    defaultValues: {
      name: '',
      role: '',
      department: '',
      employmentType: 'full_time',
      joiningDate: new Date().toISOString().slice(0, 10),
      phone: '',
      email: '',
      nationalId: '',
      visaExpiry: '',
      licenseExpiry: '',
      baseSalary: undefined as number | undefined,
      emergencyContact: '',
      skills: '',
      bankIban: '',
    },
  })

  const attForm = useForm({
    defaultValues: {
      employeeId: '',
      date: new Date().toISOString().slice(0, 10),
      clockIn: '',
      clockOut: '',
      notes: '',
    },
  })

  const leaveForm = useForm({
    defaultValues: {
      employeeId: '',
      type: 'annual',
      startDate: '',
      endDate: '',
      reason: '',
    },
  })

  const removeEmp = useMutation({
    mutationFn: deleteEmployee,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees'] }),
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const createEmp = useMutation({
    mutationFn: createEmployee,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      empForm.reset()
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const createAtt = useMutation({
    mutationFn: createAttendance,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] })
      attForm.reset({ employeeId: '', date: new Date().toISOString().slice(0, 10), clockIn: '', clockOut: '', notes: '' })
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const createLeave = useMutation({
    mutationFn: createLeaveRequest,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leave-requests'] })
      leaveForm.reset()
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const patchLeave = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateLeaveRequest(id, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leave-requests'] }),
  })

  return (
    <div>
      <PageHeader title="Human resources" subtitle="Employees, attendance, and leave requests." />

      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card title="New employee">
          <form
            className="space-y-2"
            onSubmit={empForm.handleSubmit((v) =>
              createEmp.mutate({
                name: v.name,
                role: v.role,
                department: v.department,
                employmentType: v.employmentType,
                joiningDate: v.joiningDate,
                phone: v.phone,
                email: v.email,
                nationalId: v.nationalId || undefined,
                visaExpiry: v.visaExpiry || undefined,
                licenseExpiry: v.licenseExpiry || undefined,
                baseSalary: v.baseSalary ? Number(v.baseSalary) : undefined,
                emergencyContact: v.emergencyContact || undefined,
                skills: v.skills
                  ? v.skills
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                  : undefined,
                bankIban: v.bankIban || undefined,
              }),
            )}
          >
            <Input label="Name" {...empForm.register('name', { required: true })} />
            <Input label="Role" {...empForm.register('role', { required: true })} />
            <Input label="Department" {...empForm.register('department')} />
            <Select label="Employment type" options={EMPLOYMENT_TYPE_OPTIONS} {...empForm.register('employmentType')} />
            <Input label="National ID" {...empForm.register('nationalId')} />
            <Input label="Joining date" type="date" {...empForm.register('joiningDate')} />
            <Input label="Visa expiry" type="date" {...empForm.register('visaExpiry')} />
            <Input label="License expiry" type="date" {...empForm.register('licenseExpiry')} />
            <Input label="Base salary" type="number" step="0.01" {...empForm.register('baseSalary')} />
            <Input label="Emergency contact" {...empForm.register('emergencyContact')} />
            <Input label="Skills (comma)" {...empForm.register('skills')} />
            <Input label="Bank IBAN" {...empForm.register('bankIban')} />
            <Input label="Phone" {...empForm.register('phone')} />
            <Input label="Email" {...empForm.register('email')} />
            <Button type="submit" size="sm" disabled={createEmp.isPending}>
              Add employee
            </Button>
          </form>
        </Card>
        <Card title="Log attendance">
          <form
            className="space-y-2"
            onSubmit={attForm.handleSubmit((v) =>
              createAtt.mutate({
                employeeId: v.employeeId,
                date: v.date,
                clockIn: v.clockIn || undefined,
                clockOut: v.clockOut || undefined,
                notes: v.notes,
              }),
            )}
          >
            <Select label="Employee" options={employeeOptions} {...attForm.register('employeeId', { required: true })} />
            <Input label="Date" type="date" {...attForm.register('date')} />
            <Input label="Clock in (ISO optional)" {...attForm.register('clockIn')} />
            <Button type="submit" size="sm" disabled={createAtt.isPending}>
              Save attendance
            </Button>
          </form>
        </Card>
        <Card title="Leave request">
          <form
            className="space-y-2"
            onSubmit={leaveForm.handleSubmit((v) => createLeave.mutate(v))}
          >
            <Select label="Employee" options={employeeOptions} {...leaveForm.register('employeeId', { required: true })} />
            <Select label="Type" options={LEAVE_TYPE_OPTIONS} {...leaveForm.register('type')} />
            <Input label="Start" type="date" {...leaveForm.register('startDate')} />
            <Input label="End" type="date" {...leaveForm.register('endDate')} />
            <Button type="submit" size="sm" disabled={createLeave.isPending}>
              Submit leave
            </Button>
          </form>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Employees">
          <ul className="divide-y divide-steel-100 text-sm">
            {employees.map((e) => (
              <li key={e.id} className="py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {e.name} <span className="text-steel-500">({e.role})</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-steel-500">{e.employeeNumber}</span>
                    <Link to={`/hr/employees/${e.id}`}>
                      <Button size="sm" variant="secondary" type="button">
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                    </Link>
                    {canWrite && (
                      <Link to={`/hr/employees/${e.id}/edit`}>
                        <Button size="sm" variant="secondary" type="button">
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      </Link>
                    )}
                    {canWrite && (
                      <Button
                        size="sm"
                        variant="danger"
                        type="button"
                        disabled={removeEmp.isPending}
                        onClick={() => {
                          if (confirm(`Deactivate employee ${e.name}?`)) removeEmp.mutate(e.id)
                        }}
                      >
                        Deactivate
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      type="button"
                      onClick={() =>
                        setDocsEmployeeId((id) => (id === e.id ? null : e.id))
                      }
                    >
                      Docs
                    </Button>
                  </div>
                </div>
                {docsEmployeeId === e.id && (
                  <div className="mt-3">
                    <MediaAttachments
                      entityType="employee"
                      entityId={e.id}
                      label="Employee documents (visa, license, contracts)"
                      compact
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Recent attendance">
          <ul className="divide-y divide-steel-100 text-sm">
            {attendance.slice(0, 8).map((a) => (
              <li key={a.id} className="py-2">
                {a.employeeName} · {a.date}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Leave requests" className="mt-6">
        <ul className="divide-y divide-steel-100 text-sm">
          {leave.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="font-medium">{l.employeeName}</p>
                <p className="text-xs text-steel-500">
                  {l.type} · {formatDate(l.startDate)} → {formatDate(l.endDate)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={l.status === 'approved' ? 'green' : l.status === 'rejected' ? 'red' : 'amber'}>
                  {l.status}
                </Badge>
                {l.status === 'pending' && (
                  <>
                    <Button size="sm" onClick={() => patchLeave.mutate({ id: l.id, status: 'approved' })}>
                      Approve
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => patchLeave.mutate({ id: l.id, status: 'rejected' })}>
                      Reject
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
