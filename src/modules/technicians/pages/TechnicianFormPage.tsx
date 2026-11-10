import { useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createTechnician,
  getTechnician,
  updateTechnician,
  type TechnicianInput,
} from '@/shared/api/workshopApi'
import { listEmployees } from '@/shared/api/adminApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { MediaAttachments } from '@/shared/components/media/MediaAttachments'
import type { Technician } from '@/shared/types'

const SPECIALTY_OPTIONS = [
  { value: 'Engine / Diagnostics', label: 'Engine / Diagnostics' },
  { value: 'Electrical', label: 'Electrical' },
  { value: 'Body / Paint', label: 'Body / Paint' },
  { value: 'AC / Cooling', label: 'AC / Cooling' },
  { value: 'Transmission', label: 'Transmission' },
  { value: 'Brakes / Suspension', label: 'Brakes / Suspension' },
  { value: 'General', label: 'General mechanic' },
  { value: 'Helper / Laborer', label: 'Helper / Laborer' },
]

const LEVEL_OPTIONS = [
  { value: 'junior', label: 'Junior' },
  { value: 'mid', label: 'Mid' },
  { value: 'senior', label: 'Senior' },
  { value: 'lead', label: 'Lead / Foreman' },
]

const STATUS_OPTIONS = [
  { value: 'idle', label: 'Idle / Available' },
  { value: 'working', label: 'Working' },
  { value: 'off', label: 'Off duty' },
]

const ID_DOC_OPTIONS = [
  { value: 'national_id', label: 'National ID' },
  { value: 'iqama', label: 'Iqama' },
  { value: 'passport', label: 'Passport' },
]

type FormValues = {
  name: string
  specialty: string
  status: string
  level: string
  phone: string
  email: string
  employeeId: string
  nationalId: string
  idDocType: string
  idDocNumber: string
  idDocExpiry: string
  idVerified: boolean
  licenseNumber: string
  licenseType: string
  licenseExpiry: string
  licenseVerified: boolean
  experienceYears: number
  joiningDate: string
  baseSalary: number
  hourlyRate: number
  overtimeRate: number
  skills: string
  certifications: string
  emergencyContact: string
  bayPreference: string
  docsVerified: boolean
  docsNotes: string
  notes: string
  isActive: boolean
}

const emptyForm: FormValues = {
  name: '',
  specialty: 'General',
  status: 'idle',
  level: 'mid',
  phone: '',
  email: '',
  employeeId: '',
  nationalId: '',
  idDocType: 'national_id',
  idDocNumber: '',
  idDocExpiry: '',
  idVerified: false,
  licenseNumber: '',
  licenseType: '',
  licenseExpiry: '',
  licenseVerified: false,
  experienceYears: 0,
  joiningDate: '',
  baseSalary: 0,
  hourlyRate: 0,
  overtimeRate: 0,
  skills: '',
  certifications: '',
  emergencyContact: '',
  bayPreference: '',
  docsVerified: false,
  docsNotes: '',
  notes: '',
  isActive: true,
}

function toInput(v: FormValues): TechnicianInput {
  return {
    name: v.name.trim(),
    specialty: v.specialty,
    status: v.status,
    level: v.level,
    phone: v.phone,
    email: v.email,
    employeeId: v.employeeId || undefined,
    nationalId: v.nationalId,
    idDocType: v.idDocType,
    idDocNumber: v.idDocNumber,
    idDocExpiry: v.idDocExpiry || undefined,
    idVerified: v.idVerified,
    licenseNumber: v.licenseNumber,
    licenseType: v.licenseType,
    licenseExpiry: v.licenseExpiry || undefined,
    licenseVerified: v.licenseVerified,
    experienceYears: Number(v.experienceYears) || 0,
    joiningDate: v.joiningDate || undefined,
    baseSalary: Number(v.baseSalary) || 0,
    hourlyRate: Number(v.hourlyRate) || 0,
    overtimeRate: Number(v.overtimeRate) || 0,
    skills: v.skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    certifications: v.certifications,
    emergencyContact: v.emergencyContact,
    bayPreference: v.bayPreference,
    docsVerified: v.docsVerified,
    docsNotes: v.docsNotes,
    notes: v.notes,
    isActive: v.isActive,
  }
}

function fromTech(t: Technician): FormValues {
  return {
    name: t.name,
    specialty: t.specialty,
    status: t.status,
    level: t.level || 'mid',
    phone: t.phone || '',
    email: t.email || '',
    employeeId: t.employeeId || '',
    nationalId: t.nationalId || '',
    idDocType: t.idDocType || 'national_id',
    idDocNumber: t.idDocNumber || '',
    idDocExpiry: t.idDocExpiry?.slice(0, 10) || '',
    idVerified: Boolean(t.idVerified),
    licenseNumber: t.licenseNumber || '',
    licenseType: t.licenseType || '',
    licenseExpiry: t.licenseExpiry?.slice(0, 10) || '',
    licenseVerified: Boolean(t.licenseVerified),
    experienceYears: t.experienceYears || 0,
    joiningDate: t.joiningDate?.slice(0, 10) || '',
    baseSalary: t.baseSalary || 0,
    hourlyRate: t.hourlyRate || 0,
    overtimeRate: t.overtimeRate || 0,
    skills: (t.skills || []).join(', '),
    certifications: t.certifications || '',
    emergencyContact: t.emergencyContact || '',
    bayPreference: t.bayPreference || '',
    docsVerified: Boolean(t.docsVerified),
    docsNotes: t.docsNotes || '',
    notes: t.notes || '',
    isActive: t.isActive !== false,
  }
}

export function TechnicianFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const qc = useQueryClient()

  const { data: existing, isLoading } = useQuery({
    queryKey: ['technician', id],
    queryFn: () => getTechnician(id!),
    enabled: isEdit,
  })
  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: listEmployees,
  })

  const form = useForm<FormValues>({ defaultValues: emptyForm })

  useEffect(() => {
    if (existing) form.reset(fromTech(existing))
  }, [existing, form])

  const saveMut = useMutation({
    mutationFn: (vals: FormValues) =>
      isEdit ? updateTechnician(id!, toInput(vals)) : createTechnician(toInput(vals)),
    onSuccess: (t) => {
      void qc.invalidateQueries({ queryKey: ['technicians'] })
      void qc.invalidateQueries({ queryKey: ['technician', t.id] })
      navigate(`/technicians/${t.id}`)
    },
  })

  if (isEdit && isLoading) {
    return <p className="text-sm text-steel-500">Loading…</p>
  }

  const employeeOptions = [
    { value: '', label: 'No HR link' },
    ...employees.map((e) => ({
      value: e.id,
      label: `${e.employeeNumber} — ${e.name}`,
    })),
  ]

  return (
    <div>
      <PageHeader
        title={isEdit ? `Edit ${existing?.name || 'mechanic'}` : 'Add mechanic'}
        subtitle="Workshop floor technician profile"
        actions={
          <Link to={isEdit ? `/technicians/${id}` : '/technicians'}>
            <Button variant="secondary">Cancel</Button>
          </Link>
        }
      />

      {saveMut.isError && (
        <p className="mb-3 text-sm text-danger-500">{getApiErrorMessage(saveMut.error)}</p>
      )}

      <form
        className="mx-auto max-w-3xl space-y-4"
        onSubmit={form.handleSubmit((vals) => saveMut.mutate(vals))}
      >
        <Card title="Basic info">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Full name *" {...form.register('name', { required: true })} />
            <Select
              label="Specialty *"
              options={SPECIALTY_OPTIONS}
              {...form.register('specialty', { required: true })}
            />
            <Select label="Level" options={LEVEL_OPTIONS} {...form.register('level')} />
            <Select label="Bay status" options={STATUS_OPTIONS} {...form.register('status')} />
            <Input label="Phone" {...form.register('phone')} />
            <Input label="Email" type="email" {...form.register('email')} />
            <Select
              label="Link HR employee"
              options={employeeOptions}
              {...form.register('employeeId')}
            />
            <Input label="Bay preference" {...form.register('bayPreference')} />
            <Input label="Emergency contact" {...form.register('emergencyContact')} />
            <Input label="Skills (comma separated)" {...form.register('skills')} />
            <div className="sm:col-span-2">
              <Textarea label="Certifications" {...form.register('certifications')} />
            </div>
          </div>
        </Card>

        <Card title="Identity document">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="ID type" options={ID_DOC_OPTIONS} {...form.register('idDocType')} />
            <Input label="National ID" {...form.register('nationalId')} />
            <Input label="Doc number" {...form.register('idDocNumber')} />
            <Input label="ID expiry" type="date" {...form.register('idDocExpiry')} />
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" {...form.register('idVerified')} />
              ID document verified
            </label>
          </div>
        </Card>

        <Card title="License / trade permit">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="License number" {...form.register('licenseNumber')} />
            <Input label="License type" {...form.register('licenseType')} />
            <Input label="License expiry" type="date" {...form.register('licenseExpiry')} />
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" {...form.register('licenseVerified')} />
              License verified
            </label>
          </div>
        </Card>

        <Card title="Experience & salary">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Experience (years)"
              type="number"
              step="0.5"
              {...form.register('experienceYears')}
            />
            <Input label="Joining date" type="date" {...form.register('joiningDate')} />
            <Input
              label="Base salary / month"
              type="number"
              step="0.01"
              {...form.register('baseSalary')}
            />
            <Input
              label="Hourly rate"
              type="number"
              step="0.01"
              {...form.register('hourlyRate')}
            />
            <Input
              label="Overtime rate"
              type="number"
              step="0.01"
              {...form.register('overtimeRate')}
            />
          </div>
        </Card>

        <Card title="Document pack">
          <label className="mb-3 flex items-center gap-2 text-sm">
            <input type="checkbox" {...form.register('docsVerified')} />
            Full document pack verified
          </label>
          <Textarea label="Docs notes" {...form.register('docsNotes')} />
          <div className="mt-3">
            <Textarea label="Internal notes" {...form.register('notes')} />
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" {...form.register('isActive')} />
            Active on workshop roster
          </label>
        </Card>

        {isEdit && id && (
          <Card title="Upload documents">
            <MediaAttachments
              entityType="technician"
              entityId={id}
              label="ID, license, certificates"
            />
          </Card>
        )}

        <div className="flex gap-2">
          <Button type="submit" disabled={saveMut.isPending}>
            {saveMut.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Create mechanic'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate(isEdit ? `/technicians/${id}` : '/technicians')}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}
