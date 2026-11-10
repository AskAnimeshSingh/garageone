import { useEffect, useState } from 'react'
import { useFieldArray, useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  createEstimation,
  getEstimation,
  listCustomers,
  listVehicles,
  updateEstimation,
} from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import {
  LABOR_CATEGORY_OPTIONS,
  STOCK_LOCATION_OPTIONS,
} from '@/shared/data/formOptions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Button } from '@/shared/components/ui/Button'
import { Card } from '@/shared/components/ui/Card'
import { useAuthStore } from '@/shared/stores/authStore'
import { fullName, uid } from '@/shared/utils/format'
import { Plus, Trash2 } from 'lucide-react'

const schema = z.object({
  customerId: z.string().min(1),
  vehicleId: z.string().min(1),
  discountPercent: z.coerce.number().min(0).max(100),
  validUntil: z.string(),
  taxPercent: z.coerce.number().min(0).max(100).optional(),
  internalNotes: z.string(),
  customerNotes: z.string(),
  shareWhatsapp: z.boolean(),
  shareEmail: z.boolean(),
  shareSms: z.boolean(),
  laborLines: z.array(
    z.object({
      description: z.string().min(1),
      hours: z.coerce.number().min(0),
      rate: z.coerce.number().min(0),
      laborCode: z.string(),
      serviceCategory: z.string(),
    }),
  ),
  partLines: z.array(
    z.object({
      partNumber: z.string().min(1),
      partName: z.string().min(1),
      qty: z.coerce.number().min(1),
      unitPrice: z.coerce.number().min(0),
      warehouseLocation: z.string(),
    }),
  ),
})

type FormValues = z.infer<typeof schema>

export function EstimationFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const user = useAuthStore((s) => s.user)!
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [apiError, setApiError] = useState('')

  const { data: existing, isLoading } = useQuery({
    queryKey: ['estimation', id],
    queryFn: () => getEstimation(id!),
    enabled: isEdit,
  })

  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: () => listCustomers() })
  const { data: vehicles = [] } = useQuery({ queryKey: ['vehicles'], queryFn: () => listVehicles() })

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      customerId: '',
      vehicleId: '',
      discountPercent: 0,
      validUntil: '',
      taxPercent: 15,
      internalNotes: '',
      customerNotes: '',
      shareWhatsapp: true,
      shareEmail: false,
      shareSms: false,
      laborLines: [{ description: '', hours: 1, rate: 150, laborCode: '', serviceCategory: '' }],
      partLines: [{ partNumber: '', partName: '', qty: 1, unitPrice: 0, warehouseLocation: '' }],
    },
  })

  const laborArray = useFieldArray({ control: form.control, name: 'laborLines' })
  const partArray = useFieldArray({ control: form.control, name: 'partLines' })
  const customerId = form.watch('customerId')
  const customerVehicles = vehicles.filter((v) => v.customerId === customerId)

  useEffect(() => {
    if (!existing) return
    form.reset({
      customerId: existing.customerId,
      vehicleId: existing.vehicleId,
      discountPercent: existing.discountPercent,
      validUntil: existing.validUntil?.slice(0, 10) ?? '',
      taxPercent: existing.taxPercent ?? 15,
      internalNotes: existing.internalNotes ?? '',
      customerNotes: existing.customerNotes ?? '',
      shareWhatsapp: existing.sharedVia?.includes('whatsapp') ?? false,
      shareEmail: existing.sharedVia?.includes('email') ?? false,
      shareSms: existing.sharedVia?.includes('sms') ?? false,
      laborLines: existing.laborLines.length
        ? existing.laborLines.map((l) => ({
            description: l.description,
            hours: l.hours,
            rate: l.rate,
            laborCode: l.laborCode ?? '',
            serviceCategory: l.serviceCategory ?? '',
          }))
        : [{ description: '', hours: 1, rate: 150, laborCode: '', serviceCategory: '' }],
      partLines: existing.partLines.length
        ? existing.partLines.map((p) => ({
            partNumber: p.partNumber,
            partName: p.partName,
            qty: p.qty,
            unitPrice: p.unitPrice,
            warehouseLocation: p.warehouseLocation ?? '',
          }))
        : [{ partNumber: '', partName: '', qty: 1, unitPrice: 0, warehouseLocation: '' }],
    })
  }, [existing, form])

  const mutation = useMutation({
    mutationFn: (payload: Parameters<typeof createEstimation>[0]) =>
      isEdit
        ? updateEstimation(id!, payload)
        : createEstimation(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['estimations'] })
      if (isEdit) void qc.invalidateQueries({ queryKey: ['estimation', id] })
      navigate(isEdit ? `/estimations/${id}` : '/estimations')
    },
    onError: (e) => setApiError(getApiErrorMessage(e)),
  })

  if (isEdit && isLoading) {
    return <p className="text-sm text-steel-500">Loading estimation…</p>
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit estimation' : 'New estimation'}
        subtitle="Labor + parts + discount. Creator is recorded. Share for remote approve/deny with e-signature link."
        actions={
          <Link to={isEdit ? `/estimations/${id}` : '/estimations'}>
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
        onSubmit={form.handleSubmit((vals) => {
          const sharedVia: Array<'whatsapp' | 'email' | 'sms'> = []
          if (vals.shareWhatsapp) sharedVia.push('whatsapp')
          if (vals.shareEmail) sharedVia.push('email')
          if (vals.shareSms) sharedVia.push('sms')
          mutation.mutate({
            customerId: vals.customerId,
            vehicleId: vals.vehicleId,
            discountPercent: vals.discountPercent,
            status: sharedVia.length ? 'sent' : 'draft',
            creatorId: existing?.creatorId ?? user.id,
            creatorName: existing?.creatorName ?? user.name,
            sharedVia,
            validUntil: vals.validUntil || undefined,
            taxPercent: vals.taxPercent,
            internalNotes: vals.internalNotes || undefined,
            customerNotes: vals.customerNotes || undefined,
            laborLines: vals.laborLines.map((l) => ({
              id: uid('ell'),
              description: l.description,
              hours: l.hours,
              rate: l.rate,
              amount: l.hours * l.rate,
              laborCode: l.laborCode || undefined,
              serviceCategory: l.serviceCategory || undefined,
            })),
            partLines: vals.partLines.map((p) => ({
              id: uid('epl'),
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
        <Card title="Details">
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label="Customer"
              options={[
                { value: '', label: 'Select…' },
                ...customers.map((c) => ({
                  value: c.id,
                  label: fullName(c.firstName, c.secondName),
                })),
              ]}
              {...form.register('customerId', { onChange: () => form.setValue('vehicleId', '') })}
            />
            <Select
              label="Vehicle"
              options={[
                { value: '', label: 'Select…' },
                ...customerVehicles.map((v) => ({
                  value: v.id,
                  label: `${v.plateNumber} · ${v.model}`,
                })),
              ]}
              {...form.register('vehicleId')}
            />
            <Input label="Discount %" type="number" {...form.register('discountPercent')} />
            <Input label="Valid until" type="date" {...form.register('validUntil')} />
            <Input label="Tax %" type="number" step="0.1" {...form.register('taxPercent')} />
            <Input label="Creator" value={user.name} disabled />
            <Textarea label="Customer notes" {...form.register('customerNotes')} />
            <Textarea label="Internal notes" {...form.register('internalNotes')} />
            <div className="flex flex-wrap gap-4 md:col-span-2 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" {...form.register('shareWhatsapp')} /> WhatsApp
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" {...form.register('shareEmail')} /> Email
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" {...form.register('shareSms')} /> SMS
              </label>
            </div>
          </div>
        </Card>

        <Card
          title="Labor"
          action={
            <Button
              size="sm"
              variant="secondary"
              type="button"
              onClick={() =>
                laborArray.append({
                  description: '',
                  hours: 1,
                  rate: 150,
                  laborCode: '',
                  serviceCategory: '',
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          }
        >
          {laborArray.fields.map((field, i) => (
            <div key={field.id} className="mb-2 grid gap-2 md:grid-cols-[90px_130px_1fr_70px_70px_40px]">
              <Input {...form.register(`laborLines.${i}.laborCode`)} placeholder="Code" />
              <Select options={LABOR_CATEGORY_OPTIONS} {...form.register(`laborLines.${i}.serviceCategory`)} />
              <Input {...form.register(`laborLines.${i}.description`)} placeholder="Description" />
              <Input type="number" {...form.register(`laborLines.${i}.hours`)} />
              <Input type="number" {...form.register(`laborLines.${i}.rate`)} />
              <Button type="button" variant="ghost" size="sm" onClick={() => laborArray.remove(i)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </Card>

        <Card
          title="Parts"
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
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          }
        >
          {partArray.fields.map((field, i) => (
            <div key={field.id} className="mb-2 grid gap-2 md:grid-cols-[100px_1fr_60px_80px_120px_40px]">
              <Input {...form.register(`partLines.${i}.partNumber`)} placeholder="Part #" />
              <Input {...form.register(`partLines.${i}.partName`)} placeholder="Name" />
              <Input type="number" {...form.register(`partLines.${i}.qty`)} />
              <Input type="number" {...form.register(`partLines.${i}.unitPrice`)} />
              <Select
                options={[{ value: '', label: 'Loc…' }, ...STOCK_LOCATION_OPTIONS]}
                {...form.register(`partLines.${i}.warehouseLocation`)}
              />
              <Button type="button" variant="ghost" size="sm" onClick={() => partArray.remove(i)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </Card>

        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending
            ? 'Saving…'
            : isEdit
              ? 'Save changes'
              : 'Create & share estimation'}
        </Button>
      </form>
    </div>
  )
}
