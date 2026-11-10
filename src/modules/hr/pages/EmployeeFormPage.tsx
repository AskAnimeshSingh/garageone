import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getEmployee, updateEmployee } from '@/shared/api/adminApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { EMPLOYMENT_TYPE_OPTIONS } from '@/shared/data/formOptions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Button } from '@/shared/components/ui/Button'

type EmployeeFormValues = {
  name: string
  role: string
  department: string
  employmentType: string
  joiningDate: string
  phone: string
  email: string
  nationalId: string
  visaExpiry: string
  licenseExpiry: string
  baseSalary?: number
  emergencyContact: string
  skills: string
  bankIban: string
  isActive: boolean
}

export function EmployeeFormPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [apiError, setApiError] = useState('')

  const { data: existing, isLoading } = useQuery({
    queryKey: ['employee', id],
    queryFn: () => getEmployee(id),
    enabled: Boolean(id),
  })

  const form = useForm<EmployeeFormValues>({
    defaultValues: {
      name: '',
      role: '',
      department: '',
      employmentType: 'full_time',
      joiningDate: '',
      phone: '',
      email: '',
      nationalId: '',
      visaExpiry: '',
      licenseExpiry: '',
      baseSalary: undefined,
      emergencyContact: '',
      skills: '',
      bankIban: '',
      isActive: true,
    },
  })

  useEffect(() => {
    if (!existing) return
    form.reset({
      name: existing.name,
      role: existing.role,
      department: existing.department,
      employmentType: existing.employmentType,
      joiningDate: existing.joiningDate,
      phone: existing.phone,
      email: existing.email,
      nationalId: existing.nationalId ?? '',
      visaExpiry: existing.visaExpiry?.slice(0, 10) ?? '',
      licenseExpiry: existing.licenseExpiry?.slice(0, 10) ?? '',
      baseSalary: existing.baseSalary,
      emergencyContact: existing.emergencyContact ?? '',
      skills: existing.skills?.join(', ') ?? '',
      bankIban: existing.bankIban ?? '',
      isActive: existing.isActive,
    })
  }, [existing, form])

  const mutation = useMutation({
    mutationFn: (vals: EmployeeFormValues) =>
      updateEmployee(id, {
        name: vals.name,
        role: vals.role,
        department: vals.department,
        employmentType: vals.employmentType,
        joiningDate: vals.joiningDate,
        phone: vals.phone,
        email: vals.email,
        nationalId: vals.nationalId || undefined,
        visaExpiry: vals.visaExpiry || undefined,
        licenseExpiry: vals.licenseExpiry || undefined,
        baseSalary: vals.baseSalary ? Number(vals.baseSalary) : undefined,
        emergencyContact: vals.emergencyContact || undefined,
        skills: vals.skills
          ? vals.skills
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
        bankIban: vals.bankIban || undefined,
        isActive: vals.isActive,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void qc.invalidateQueries({ queryKey: ['employee', id] })
      navigate(`/hr/employees/${id}`)
    },
    onError: (e) => setApiError(getApiErrorMessage(e)),
  })

  if (isLoading) return <p className="text-sm text-steel-500">Loading employee…</p>

  return (
    <div>
      <PageHeader
        title="Edit employee"
        subtitle={existing ? `${existing.employeeNumber} — ${existing.name}` : ''}
        actions={
          <Link to={`/hr/employees/${id}`}>
            <Button variant="secondary">Cancel</Button>
          </Link>
        }
      />

      {apiError && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {apiError}
        </div>
      )}

      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((vals) => mutation.mutate(vals))}
      >
        <Card title="Employee details">
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Name" {...form.register('name', { required: true })} />
            <Input label="Role" {...form.register('role', { required: true })} />
            <Input label="Department" {...form.register('department')} />
            <Select
              label="Employment type"
              options={EMPLOYMENT_TYPE_OPTIONS}
              {...form.register('employmentType')}
            />
            <Input label="Joining date" type="date" {...form.register('joiningDate')} />
            <Input label="National ID" {...form.register('nationalId')} />
            <Input label="Visa expiry" type="date" {...form.register('visaExpiry')} />
            <Input label="License expiry" type="date" {...form.register('licenseExpiry')} />
            <Input label="Base salary" type="number" step="0.01" {...form.register('baseSalary')} />
            <Input label="Emergency contact" {...form.register('emergencyContact')} />
            <Input label="Skills (comma)" {...form.register('skills')} />
            <Input label="Bank IBAN" {...form.register('bankIban')} />
            <Input label="Phone" {...form.register('phone')} />
            <Input label="Email" {...form.register('email')} />
            <label className="flex items-center gap-2 text-sm md:col-span-2">
              <input type="checkbox" {...form.register('isActive')} />
              Active employee
            </label>
          </div>
        </Card>

        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </form>
    </div>
  )
}
