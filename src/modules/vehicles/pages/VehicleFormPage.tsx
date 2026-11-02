import { useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { createVehicle, listCustomers } from '@/shared/api/workshopApi'
import { MANUFACTURER_LIST, MANUFACTURERS } from '@/shared/data/manufacturers'
import {
  FUEL_TYPE_OPTIONS,
  PREFERENCE_PRESETS,
  TRANSMISSION_OPTIONS,
} from '@/shared/data/formOptions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Button } from '@/shared/components/ui/Button'
import { Card } from '@/shared/components/ui/Card'
import { cn } from '@/shared/utils/cn'
import { fullName } from '@/shared/utils/format'
import { useState } from 'react'

const schema = z.object({
  customerId: z.string().min(1, 'Select customer'),
  chassis: z
    .string()
    .length(17, 'Chassis must be exactly 17 characters')
    .regex(/^[A-Za-z0-9]+$/, 'Letters and numbers only'),
  plateNumber: z.string().min(2, 'Required'),
  manufacturer: z.string().min(1),
  model: z.string().min(1),
  year: z.coerce.number().min(1980).max(new Date().getFullYear() + 1),
  registrationDate: z.string().min(1),
  mileageKm: z.coerce.number().optional(),
  color: z.string(),
  fuelType: z.string(),
  transmission: z.string(),
  engineNumber: z.string(),
  nextServiceDueKm: z.coerce.number().optional(),
  nextServiceDueDate: z.string(),
  insuranceExpiry: z.string(),
  vinNotes: z.string(),
})

type FormValues = z.infer<typeof schema>

export function VehicleFormPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [apiError, setApiError] = useState('')
  const [preferences, setPreferences] = useState<string[]>([])
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: () => listCustomers() })

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      customerId: params.get('customerId') ?? '',
      chassis: '',
      plateNumber: '',
      manufacturer: 'Toyota',
      model: 'Camry',
      year: new Date().getFullYear(),
      registrationDate: new Date().toISOString().slice(0, 10),
      mileageKm: undefined,
      color: '',
      fuelType: '',
      transmission: '',
      engineNumber: '',
      nextServiceDueKm: undefined,
      nextServiceDueDate: '',
      insuranceExpiry: '',
      vinNotes: '',
    },
  })

  const manufacturer = watch('manufacturer')
  const models = MANUFACTURERS[manufacturer] ?? []

  const togglePreference = (preset: string) => {
    setPreferences((prev) =>
      prev.includes(preset) ? prev.filter((p) => p !== preset) : [...prev, preset],
    )
  }

  const mutation = useMutation({
    mutationFn: createVehicle,
    onSuccess: (vehicle) => {
      qc.invalidateQueries({ queryKey: ['vehicles'] })
      navigate(`/vehicles/${vehicle.id}`)
    },
    onError: (e: Error) => setApiError(e.message),
  })

  return (
    <div>
      <PageHeader
        title="New vehicle"
        subtitle="Smart registration (VIN / card scan) can be plugged into the chassis field later."
        actions={
          <Link to="/vehicles">
            <Button variant="secondary">Cancel</Button>
          </Link>
        }
      />
      <form
        className="space-y-4"
        onSubmit={handleSubmit((values) => {
          setApiError('')
          mutation.mutate({
            customerId: values.customerId,
            chassis: values.chassis.toUpperCase(),
            plateNumber: values.plateNumber,
            manufacturer: values.manufacturer,
            model: values.model,
            year: values.year,
            registrationDate: values.registrationDate,
            preferences,
            mileageKm: values.mileageKm,
            color: values.color || undefined,
            fuelType: values.fuelType || undefined,
            transmission: values.transmission || undefined,
            engineNumber: values.engineNumber || undefined,
            nextServiceDueKm: values.nextServiceDueKm,
            nextServiceDueDate: values.nextServiceDueDate || undefined,
            insuranceExpiry: values.insuranceExpiry || undefined,
            vinNotes: values.vinNotes || undefined,
          })
        })}
      >
        <Card title="Identity">
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label="Customer"
              error={errors.customerId?.message}
              options={[
                { value: '', label: 'Select customer…' },
                ...customers.map((c) => ({
                  value: c.id,
                  label: `${fullName(c.firstName, c.secondName)} (${c.customerNumber})`,
                })),
              ]}
              {...register('customerId')}
            />
            <Input
              label="Chassis / VIN (17)"
              error={errors.chassis?.message}
              maxLength={17}
              {...register('chassis')}
            />
            <Input label="Plate number" error={errors.plateNumber?.message} {...register('plateNumber')} />
            <Input label="Color" {...register('color')} />
            <Select
              label="Manufacturer"
              options={MANUFACTURER_LIST.map((m) => ({ value: m, label: m }))}
              {...register('manufacturer', {
                onChange: () => {
                  const next = MANUFACTURERS[watch('manufacturer')]?.[0] ?? ''
                  setValue('model', next)
                },
              })}
            />
            <Select
              label="Model"
              options={models.map((m) => ({ value: m, label: m }))}
              {...register('model')}
            />
            <Input label="Year" type="number" error={errors.year?.message} {...register('year')} />
            <Input
              label="Registration date"
              type="date"
              error={errors.registrationDate?.message}
              {...register('registrationDate')}
            />
          </div>
        </Card>

        <Card title="Specs">
          <div className="grid gap-4 md:grid-cols-2">
            <Select label="Fuel type" options={FUEL_TYPE_OPTIONS} {...register('fuelType')} />
            <Select label="Transmission" options={TRANSMISSION_OPTIONS} {...register('transmission')} />
            <Input label="Engine number" {...register('engineNumber')} />
            <Input label="Mileage (km)" type="number" {...register('mileageKm')} />
            <div className="md:col-span-2">
              <Textarea label="VIN notes" hint="Decode notes, import history, etc." {...register('vinNotes')} />
            </div>
          </div>
        </Card>

        <Card title="Service schedule">
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Next service due (km)" type="number" {...register('nextServiceDueKm')} />
            <Input label="Next service due date" type="date" {...register('nextServiceDueDate')} />
            <Input label="Insurance expiry" type="date" {...register('insuranceExpiry')} />
          </div>
        </Card>

        <Card title="Preferences">
          <p className="mb-3 text-sm text-steel-600">Tap presets to toggle handling preferences.</p>
          <div className="flex flex-wrap gap-2">
            {PREFERENCE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => togglePreference(preset)}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-sm transition',
                  preferences.includes(preset)
                    ? 'border-steel-800 bg-steel-800 text-white'
                    : 'border-steel-200 bg-white text-steel-700 hover:border-steel-400',
                )}
              >
                {preset}
              </button>
            ))}
          </div>
        </Card>

        {apiError && <p className="text-sm text-danger-500">{apiError}</p>}
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : 'Create vehicle'}
        </Button>
      </form>
    </div>
  )
}
