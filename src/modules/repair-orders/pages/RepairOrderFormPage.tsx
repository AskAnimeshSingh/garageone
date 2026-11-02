import { useFieldArray, useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { createRepairOrder, listCustomers, listVehicles } from '@/shared/api/workshopApi'
import {
  FUEL_LEVEL_OPTIONS,
  LABOR_CATEGORY_OPTIONS,
  PRIORITY_OPTIONS,
  SERVICE_TYPE_OPTIONS,
  STOCK_LOCATION_OPTIONS,
} from '@/shared/data/formOptions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Button } from '@/shared/components/ui/Button'
import { Card } from '@/shared/components/ui/Card'
import { useAuthStore } from '@/shared/stores/authStore'
import { calcLinesTotal, formatCurrency, fullName, uid } from '@/shared/utils/format'
import { PAYMENT_TYPE_LABELS } from '@/shared/types'
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'

const lineLabor = z.object({
  description: z.string().min(1),
  hours: z.coerce.number().min(0),
  rate: z.coerce.number().min(0),
  laborCode: z.string(),
  serviceCategory: z.string(),
})

const linePart = z.object({
  partNumber: z.string().min(1),
  partName: z.string().min(1),
  qty: z.coerce.number().min(1),
  unitPrice: z.coerce.number().min(0),
  warehouseLocation: z.string(),
})

const schema = z.object({
  customerId: z.string().min(1),
  vehicleId: z.string().min(1),
  paymentType: z.enum([
    'cash',
    'credit',
    'internal',
    'service_contract',
    'workshop',
    'back_job',
  ]),
  customerWaiting: z.boolean(),
  discountPercent: z.coerce.number().min(0).max(100),
  complaints: z.string(),
  serviceType: z.string(),
  priority: z.string(),
  bayNumber: z.string(),
  odometerIn: z.coerce.number().optional(),
  fuelLevel: z.string(),
  promisedDeliveryAt: z.string(),
  checkInNotes: z.string(),
  internalNotes: z.string(),
  isWarranty: z.boolean(),
  isBackJob: z.boolean(),
  serviceReminderMonths: z.coerce.number().optional(),
  laborLines: z.array(lineLabor),
  partLines: z.array(linePart),
})

type FormValues = z.infer<typeof schema>

export function RepairOrderFormPage() {
  const [params] = useSearchParams()
  const user = useAuthStore((s) => s.user)!
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [wipMsg, setWipMsg] = useState('')
  const [apiError, setApiError] = useState('')

  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: () => listCustomers() })
  const { data: vehicles = [] } = useQuery({ queryKey: ['vehicles'], queryFn: () => listVehicles() })

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      customerId: params.get('customerId') ?? '',
      vehicleId: params.get('vehicleId') ?? '',
      paymentType: 'cash',
      customerWaiting: false,
      discountPercent: 0,
      complaints: '',
      serviceType: 'general',
      priority: 'normal',
      bayNumber: '',
      odometerIn: undefined,
      fuelLevel: '',
      promisedDeliveryAt: '',
      checkInNotes: '',
      internalNotes: '',
      isWarranty: false,
      isBackJob: false,
      serviceReminderMonths: undefined,
      laborLines: [{ description: '', hours: 1, rate: 120, laborCode: '', serviceCategory: '' }],
      partLines: [],
    },
  })

  const laborArray = useFieldArray({ control: form.control, name: 'laborLines' })
  const partArray = useFieldArray({ control: form.control, name: 'partLines' })

  const customerId = form.watch('customerId')
  const values = form.watch()
  const customerVehicles = vehicles.filter((v) => v.customerId === customerId)

  const laborWithAmount = values.laborLines.map((l) => ({
    ...l,
    amount: Number(l.hours || 0) * Number(l.rate || 0),
  }))
  const partsWithAmount = values.partLines.map((p) => ({
    ...p,
    amount: Number(p.qty || 0) * Number(p.unitPrice || 0),
  }))
  const totals = calcLinesTotal(laborWithAmount, partsWithAmount, Number(values.discountPercent || 0))

  const mutation = useMutation({
    mutationFn: createRepairOrder,
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['repair-orders'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      if (result.wipWarnings.length) {
        setWipMsg(
          `Duplicate / WIP warning: unfinished jobs ${result.wipWarnings.map((w) => w.roNumber).join(', ')}`,
        )
      }
      navigate(`/repair-orders/${result.repairOrder.id}`)
    },
    onError: (e: Error) => setApiError(e.message),
  })

  return (
    <div>
      <PageHeader
        title="Create repair order"
        subtitle="Walk-in job card with payment type, labor/parts lines, discount, creator name, and waiting priority."
        actions={
          <Link to="/repair-orders">
            <Button variant="secondary">Cancel</Button>
          </Link>
        }
      />

      {wipMsg && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
          {wipMsg}
        </div>
      )}

      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((vals) => {
          setApiError('')
          mutation.mutate({
            customerId: vals.customerId,
            vehicleId: vals.vehicleId,
            paymentType: vals.paymentType,
            customerWaiting: vals.customerWaiting,
            status: 'not_started',
            creatorId: user.id,
            creatorName: user.name,
            advisorId: user.id,
            advisorName: user.name,
            discountPercent: vals.discountPercent,
            complaints: vals.complaints,
            technicianIds: [],
            serviceType: vals.serviceType,
            priority: vals.priority,
            bayNumber: vals.bayNumber || undefined,
            odometerIn: vals.odometerIn,
            fuelLevel: vals.fuelLevel || undefined,
            promisedDeliveryAt: vals.promisedDeliveryAt
              ? new Date(vals.promisedDeliveryAt).toISOString()
              : undefined,
            checkInNotes: vals.checkInNotes || undefined,
            internalNotes: vals.internalNotes || undefined,
            isWarranty: vals.isWarranty,
            isBackJob: vals.isBackJob,
            serviceReminderMonths: vals.serviceReminderMonths,
            laborLines: vals.laborLines.map((l) => ({
              id: uid('ll'),
              description: l.description,
              hours: l.hours,
              rate: l.rate,
              amount: l.hours * l.rate,
              laborCode: l.laborCode || undefined,
              serviceCategory: l.serviceCategory || undefined,
            })),
            partLines: vals.partLines.map((p) => ({
              id: uid('pl'),
              partNumber: p.partNumber,
              partName: p.partName,
              qty: p.qty,
              unitPrice: p.unitPrice,
              amount: p.qty * p.unitPrice,
              warehouseLocation: p.warehouseLocation || undefined,
            })),
          })
        })}
      >
        <Card title="Customer & vehicle">
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label="Customer"
              error={form.formState.errors.customerId?.message}
              options={[
                { value: '', label: 'Select…' },
                ...customers.map((c) => ({
                  value: c.id,
                  label: `${fullName(c.firstName, c.secondName)} · ${c.mobile}`,
                })),
              ]}
              {...form.register('customerId', {
                onChange: () => form.setValue('vehicleId', ''),
              })}
            />
            <Select
              label="Vehicle"
              error={form.formState.errors.vehicleId?.message}
              options={[
                { value: '', label: 'Select…' },
                ...customerVehicles.map((v) => ({
                  value: v.id,
                  label: `${v.plateNumber} · ${v.manufacturer} ${v.model}`,
                })),
              ]}
              {...form.register('vehicleId')}
            />
            <div className="md:col-span-2">
              <Textarea label="Customer complaints" {...form.register('complaints')} />
            </div>
          </div>
        </Card>

        <Card title="Check-in & tracking">
          <div className="grid gap-4 md:grid-cols-2">
            <Select label="Service type" options={SERVICE_TYPE_OPTIONS} {...form.register('serviceType')} />
            <Select label="Priority" options={PRIORITY_OPTIONS} {...form.register('priority')} />
            <Input label="Bay number" {...form.register('bayNumber')} />
            <Input label="Odometer in (km)" type="number" {...form.register('odometerIn')} />
            <Select label="Fuel level" options={FUEL_LEVEL_OPTIONS} {...form.register('fuelLevel')} />
            <Input label="Promised delivery" type="datetime-local" {...form.register('promisedDeliveryAt')} />
            <Textarea label="Check-in notes" {...form.register('checkInNotes')} />
            <Textarea label="Internal notes" {...form.register('internalNotes')} />
            <label className="flex items-center gap-2 text-sm text-steel-800">
              <input type="checkbox" {...form.register('isWarranty')} />
              Warranty job
            </label>
            <label className="flex items-center gap-2 text-sm text-steel-800">
              <input type="checkbox" {...form.register('isBackJob')} />
              Back job
            </label>
            <Input
              label="Service reminder (months)"
              type="number"
              hint="Months until next service reminder"
              {...form.register('serviceReminderMonths')}
            />
          </div>
        </Card>

        <Card title="Commercial">
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label="Payment type"
              options={Object.entries(PAYMENT_TYPE_LABELS).map(([value, label]) => ({
                value,
                label,
              }))}
              {...form.register('paymentType')}
            />
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-steel-800">
              <input type="checkbox" {...form.register('customerWaiting')} />
              Customer waiting (priority tag)
            </label>
            <Input label="Creator" value={user.name} disabled />
            <Input
              label="Discount %"
              type="number"
              step="0.1"
              {...form.register('discountPercent')}
            />
          </div>
        </Card>

        <Card
          title="Labor lines"
          action={
            <Button
              size="sm"
              variant="secondary"
              type="button"
              onClick={() =>
                laborArray.append({
                  description: '',
                  hours: 1,
                  rate: 120,
                  laborCode: '',
                  serviceCategory: '',
                })
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add labor
            </Button>
          }
        >
          <div className="space-y-3">
            {laborArray.fields.map((field, index) => (
              <div key={field.id} className="grid gap-2 md:grid-cols-[100px_140px_1fr_80px_80px_40px]">
                <Input placeholder="Labor code" {...form.register(`laborLines.${index}.laborCode`)} />
                <Select
                  options={LABOR_CATEGORY_OPTIONS}
                  {...form.register(`laborLines.${index}.serviceCategory`)}
                />
                <Input placeholder="Description" {...form.register(`laborLines.${index}.description`)} />
                <Input type="number" step="0.25" placeholder="Hours" {...form.register(`laborLines.${index}.hours`)} />
                <Input type="number" placeholder="Rate" {...form.register(`laborLines.${index}.rate`)} />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-danger-500"
                  onClick={() => laborArray.remove(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Parts lines"
          action={
            <Button
              size="sm"
              variant="secondary"
              type="button"
              onClick={() =>
                partArray.append({
                  partNumber: '',
                  partName: '',
                  qty: 1,
                  unitPrice: 0,
                  warehouseLocation: '',
                })
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add part
            </Button>
          }
        >
          {partArray.fields.length === 0 ? (
            <p className="text-sm text-steel-500">No parts added. Search later by part number or name.</p>
          ) : (
            <div className="space-y-3">
              {partArray.fields.map((field, index) => (
                <div
                  key={field.id}
                  className="grid gap-2 md:grid-cols-[120px_1fr_70px_90px_130px_40px]"
                >
                  <Input placeholder="Part #" {...form.register(`partLines.${index}.partNumber`)} />
                  <Input placeholder="Part name" {...form.register(`partLines.${index}.partName`)} />
                  <Input type="number" placeholder="Qty" {...form.register(`partLines.${index}.qty`)} />
                  <Input
                    type="number"
                    placeholder="Price"
                    {...form.register(`partLines.${index}.unitPrice`)}
                  />
                  <Select
                    options={[{ value: '', label: 'Location…' }, ...STOCK_LOCATION_OPTIONS]}
                    {...form.register(`partLines.${index}.warehouseLocation`)}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-danger-500"
                    onClick={() => partArray.remove(index)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Totals">
          <div className="flex flex-wrap gap-6 text-sm">
            <div>
              <p className="text-steel-500">Subtotal</p>
              <p className="text-lg font-semibold">{formatCurrency(totals.subtotal)}</p>
            </div>
            <div>
              <p className="text-steel-500">Discount</p>
              <p className="text-lg font-semibold">{formatCurrency(totals.discount)}</p>
            </div>
            <div>
              <p className="text-steel-500">Total</p>
              <p className="text-lg font-semibold text-steel-950">{formatCurrency(totals.total)}</p>
            </div>
          </div>
          {apiError && <p className="mt-3 text-sm text-danger-500">{apiError}</p>}
          <Button type="submit" className="mt-4" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating…' : 'Create job card'}
          </Button>
        </Card>
      </form>
    </div>
  )
}
