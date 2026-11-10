import { useEffect, useRef, useState } from 'react'
import { useFieldArray, useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  createInspection,
  getInspection,
  listRepairOrders,
  updateInspection,
} from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { FUEL_LEVEL_OPTIONS } from '@/shared/data/formOptions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Button } from '@/shared/components/ui/Button'
import { Card } from '@/shared/components/ui/Card'
import {
  MediaAttachments,
  type MediaAttachmentsHandle,
} from '@/shared/components/media/MediaAttachments'
import { useAuthStore } from '@/shared/stores/authStore'
import { uid } from '@/shared/utils/format'
import { Plus, Trash2 } from 'lucide-react'

const schema = z.object({
  repairOrderId: z.string().min(1),
  complaints: z.string(),
  mediaNotes: z.string(),
  signed: z.boolean(),
  odometerKm: z.coerce.number().optional(),
  fuelLevel: z.string(),
  shareWhatsapp: z.boolean(),
  shareEmail: z.boolean(),
  shareSms: z.boolean(),
  items: z.array(
    z.object({
      area: z.string().min(1),
      level: z.enum(['required_replace', 'replace_next_time', 'good_condition']),
      comments: z.string(),
    }),
  ),
})

type FormValues = z.infer<typeof schema>

export function InspectionFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const [params] = useSearchParams()
  const user = useAuthStore((s) => s.user)!
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [apiError, setApiError] = useState('')
  const mediaRef = useRef<MediaAttachmentsHandle>(null)
  const { data: existing, isLoading } = useQuery({
    queryKey: ['inspection', id],
    queryFn: () => getInspection(id!),
    enabled: isEdit,
  })
  const { data: ros = [] } = useQuery({ queryKey: ['repair-orders'], queryFn: () => listRepairOrders() })

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      repairOrderId: params.get('repairOrderId') ?? '',
      complaints: '',
      mediaNotes: '',
      signed: false,
      odometerKm: undefined,
      fuelLevel: '',
      shareWhatsapp: false,
      shareEmail: false,
      shareSms: false,
      items: [
        { area: 'Engine oil', level: 'good_condition', comments: '' },
        { area: 'Brakes', level: 'replace_next_time', comments: '' },
        { area: 'Tires', level: 'good_condition', comments: '' },
      ],
    },
  })

  const itemsArray = useFieldArray({ control: form.control, name: 'items' })

  useEffect(() => {
    if (!existing) return
    form.reset({
      repairOrderId: existing.repairOrderId,
      complaints: existing.complaints ?? '',
      mediaNotes: existing.mediaNotes ?? '',
      signed: existing.signed,
      odometerKm: existing.odometerKm,
      fuelLevel: existing.fuelLevel ?? '',
      shareWhatsapp: existing.sharedVia?.includes('whatsapp') ?? false,
      shareEmail: existing.sharedVia?.includes('email') ?? false,
      shareSms: existing.sharedVia?.includes('sms') ?? false,
      items: existing.items.length
        ? existing.items.map((item) => ({
            area: item.area,
            level: item.level,
            comments: item.comments ?? '',
          }))
        : [{ area: '', level: 'good_condition' as const, comments: '' }],
    })
  }, [existing, form])

  const mutation = useMutation({
    mutationFn: (payload: Parameters<typeof createInspection>[0]) =>
      isEdit ? updateInspection(id!, payload) : createInspection(payload),
    onSuccess: async (saved) => {
      try {
        await mediaRef.current?.flush(saved.id)
      } catch {
        // Inspection saved; media can be added later from detail flows
      }
      void qc.invalidateQueries({ queryKey: ['inspections'] })
      if (isEdit) void qc.invalidateQueries({ queryKey: ['inspection', id] })
      navigate(isEdit ? `/inspections/${id}` : '/inspections')
    },
    onError: (e) => setApiError(getApiErrorMessage(e)),
  })

  if (isEdit && isLoading) {
    return <p className="text-sm text-steel-500">Loading inspection…</p>
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit inspection report' : 'New inspection report'}
        subtitle="Optional photos/videos, complaints, and electronic customer signature."
        actions={
          <Link to={isEdit ? `/inspections/${id}` : '/inspections'}>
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
          const ro = ros.find((r) => r.id === vals.repairOrderId)
          const customerId = isEdit && existing ? existing.customerId : ro?.customerId
          const vehicleId = isEdit && existing ? existing.vehicleId : ro?.vehicleId
          if (!customerId || !vehicleId) return
          const sharedVia: string[] = []
          if (vals.shareWhatsapp) sharedVia.push('whatsapp')
          if (vals.shareEmail) sharedVia.push('email')
          if (vals.shareSms) sharedVia.push('sms')
          mutation.mutate({
            repairOrderId: vals.repairOrderId,
            customerId,
            vehicleId,
            complaints: vals.complaints,
            mediaNotes: vals.mediaNotes,
            signed: vals.signed,
            odometerKm: vals.odometerKm,
            fuelLevel: vals.fuelLevel || undefined,
            sharedVia: sharedVia.length ? sharedVia : undefined,
            creatorName: isEdit && existing ? existing.creatorName : user.name,
            items: vals.items.map((item: FormValues['items'][number]) => ({ id: uid('ii'), ...item })),
          })
        })}
      >
        <Card title="Header">
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label="Repair order"
              options={[
                { value: '', label: 'Select…' },
                ...ros.map((r) => ({ value: r.id, label: r.roNumber })),
              ]}
              {...form.register('repairOrderId')}
            />
            <Input label="Inspector" value={user.name} disabled />
            <Input label="Odometer (km)" type="number" {...form.register('odometerKm')} />
            <Select label="Fuel level" options={FUEL_LEVEL_OPTIONS} {...form.register('fuelLevel')} />
            <div className="md:col-span-2">
              <Textarea label="Customer complaints" {...form.register('complaints')} />
            </div>
            <div className="md:col-span-2">
              <MediaAttachments
                ref={mediaRef}
                entityType="inspection"
                entityId={isEdit ? id : undefined}
                label="Inspection photos / videos / PDFs (optional)"
              />
            </div>
            <div className="md:col-span-2">
              <Textarea
                label="Media notes (optional)"
                hint="Short description of what the attachments show"
                {...form.register('mediaNotes')}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" {...form.register('signed')} />
              Electronic customer signature captured
            </label>
            <div className="flex flex-wrap gap-4 text-sm">
              <span className="w-full text-sm font-medium text-steel-700">Share report via</span>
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
          title="Inspection items"
          action={
            <Button
              size="sm"
              variant="secondary"
              type="button"
              onClick={() =>
                itemsArray.append({ area: '', level: 'good_condition', comments: '' })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add area
            </Button>
          }
        >
          {itemsArray.fields.map((field, i) => (
            <div key={field.id} className="mb-3 grid gap-2 md:grid-cols-[1fr_220px_1fr_40px]">
              <Input placeholder="Area" {...form.register(`items.${i}.area`)} />
              <Select
                options={[
                  { value: 'required_replace', label: 'Required replace' },
                  { value: 'replace_next_time', label: 'Replace next time' },
                  { value: 'good_condition', label: 'Good condition' },
                ]}
                {...form.register(`items.${i}.level`)}
              />
              <Input placeholder="Comments" {...form.register(`items.${i}.comments`)} />
              <Button type="button" variant="ghost" size="sm" onClick={() => itemsArray.remove(i)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </Card>

        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Save inspection'}
        </Button>
      </form>
    </div>
  )
}
