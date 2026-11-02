import { useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { createBooking, listCustomers, listVehicles } from '@/shared/api/workshopApi'
import {
  BOOKING_SOURCE_OPTIONS,
  PRIORITY_OPTIONS,
  SERVICE_TYPE_OPTIONS,
} from '@/shared/data/formOptions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Button } from '@/shared/components/ui/Button'
import { Card } from '@/shared/components/ui/Card'
import { useAuthStore } from '@/shared/stores/authStore'
import { fullName } from '@/shared/utils/format'
import { useMemo, useState } from 'react'

const schema = z.object({
  search: z.string(),
  customerId: z.string().min(1),
  vehicleId: z.string().min(1),
  date: z.string().min(1),
  time: z.string().min(1),
  notes: z.string(),
  serviceType: z.string(),
  priority: z.string(),
  estimatedDurationMin: z.coerce.number().optional(),
  source: z.string(),
  odometerKm: z.coerce.number().optional(),
  bayNumber: z.string(),
  contactPhone: z.string(),
})

type FormValues = z.infer<typeof schema>

export function BookingFormPage() {
  const user = useAuthStore((s) => s.user)!
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [apiError, setApiError] = useState('')
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: () => listCustomers() })
  const { data: vehicles = [] } = useQuery({ queryKey: ['vehicles'], queryFn: () => listVehicles() })

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      search: '',
      customerId: '',
      vehicleId: '',
      date: new Date().toISOString().slice(0, 10),
      time: '09:00',
      notes: '',
      serviceType: 'general',
      priority: 'normal',
      estimatedDurationMin: 60,
      source: 'phone',
      odometerKm: undefined,
      bayNumber: '',
      contactPhone: '',
    },
  })

  const search = watch('search')
  const customerId = watch('customerId')

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return customers
    return customers.filter((c) => {
      const owned = vehicles.filter((v) => v.customerId === c.id)
      return (
        c.firstName.toLowerCase().includes(q) ||
        c.secondName.toLowerCase().includes(q) ||
        c.mobile.includes(q) ||
        c.customerNumber.toLowerCase().includes(q) ||
        owned.some(
          (v) =>
            v.plateNumber.toLowerCase().includes(q) || v.chassis.toLowerCase().includes(q),
        )
      )
    })
  }, [customers, vehicles, search])

  const customerVehicles = vehicles.filter((v) => v.customerId === customerId)

  const mutation = useMutation({
    mutationFn: createBooking,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      navigate('/bookings')
    },
    onError: (e: Error) => setApiError(e.message),
  })

  return (
    <div>
      <PageHeader
        title="New booking"
        subtitle="Search by customer or vehicle details, then assign date, time, and advisor."
        actions={
          <Link to="/bookings">
            <Button variant="secondary">Cancel</Button>
          </Link>
        }
      />
      <Card>
        <form
          className="grid gap-4 md:grid-cols-2"
          onSubmit={handleSubmit((values) => {
            setApiError('')
            mutation.mutate({
              customerId: values.customerId,
              vehicleId: values.vehicleId,
              date: values.date,
              time: values.time,
              advisorId: user.id,
              advisorName: user.name,
              notes: values.notes,
              status: 'confirmed',
              serviceType: values.serviceType,
              priority: values.priority,
              estimatedDurationMin: values.estimatedDurationMin,
              source: values.source,
              odometerKm: values.odometerKm,
              bayNumber: values.bayNumber || undefined,
              contactPhone: values.contactPhone || undefined,
            })
          })}
        >
          <div className="md:col-span-2">
            <Input
              label="Search customer or vehicle"
              placeholder="Name, mobile, plate, chassis…"
              {...register('search')}
            />
          </div>
          <Select
            label="Customer"
            error={errors.customerId?.message}
            options={[
              { value: '', label: 'Select…' },
              ...filteredCustomers.map((c) => ({
                value: c.id,
                label: `${fullName(c.firstName, c.secondName)} · ${c.mobile}`,
              })),
            ]}
            {...register('customerId', {
              onChange: () => setValue('vehicleId', ''),
            })}
          />
          <Select
            label="Vehicle"
            error={errors.vehicleId?.message}
            options={[
              { value: '', label: customerId ? 'Select vehicle…' : 'Select customer first' },
              ...customerVehicles.map((v) => ({
                value: v.id,
                label: `${v.plateNumber} · ${v.manufacturer} ${v.model}`,
              })),
            ]}
            {...register('vehicleId')}
          />
          <Input label="Date" type="date" {...register('date')} />
          <Input label="Time" type="time" {...register('time')} />
          <Select label="Service type" options={SERVICE_TYPE_OPTIONS} {...register('serviceType')} />
          <Select label="Priority" options={PRIORITY_OPTIONS} {...register('priority')} />
          <Input label="Est. duration (min)" type="number" {...register('estimatedDurationMin')} />
          <Select label="Source" options={BOOKING_SOURCE_OPTIONS} {...register('source')} />
          <Input label="Odometer (km)" type="number" {...register('odometerKm')} />
          <Input label="Bay number" {...register('bayNumber')} />
          <Input label="Contact phone" {...register('contactPhone')} />
          <Input label="Advisor" value={user.name} disabled />
          <div className="md:col-span-2">
            <Textarea label="Notes / complaint" {...register('notes')} />
          </div>
          {apiError && <p className="md:col-span-2 text-sm text-danger-500">{apiError}</p>}
          <div className="md:col-span-2">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Creating…' : 'Create booking'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
