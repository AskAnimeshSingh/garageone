import { useFieldArray, useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { createInspection, listRepairOrders } from '@/shared/api/workshopApi'
import { FUEL_LEVEL_OPTIONS } from '@/shared/data/formOptions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Button } from '@/shared/components/ui/Button'
import { Card } from '@/shared/components/ui/Card'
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
  const [params] = useSearchParams()
  const user = useAuthStore((s) => s.user)!
  const navigate = useNavigate()
  const qc = useQueryClient()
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

  const mutation = useMutation({
    mutationFn: createInspection,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inspections'] })
      navigate('/inspections')
    },
  })

  return (
    <div>
      <PageHeader
        title="New inspection report"
        subtitle="Attach photos/videos (noted for now), capture complaints, and capture electronic customer signature."
        actions={
          <Link to="/inspections">
            <Button variant="secondary">Cancel</Button>
          </Link>
        }
      />

      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((vals) => {
          const ro = ros.find((r) => r.id === vals.repairOrderId)
          if (!ro) return
          const sharedVia: string[] = []
          if (vals.shareWhatsapp) sharedVia.push('whatsapp')
          if (vals.shareEmail) sharedVia.push('email')
          if (vals.shareSms) sharedVia.push('sms')
          mutation.mutate({
            repairOrderId: vals.repairOrderId,
            customerId: ro.customerId,
            vehicleId: ro.vehicleId,
            complaints: vals.complaints,
            mediaNotes: vals.mediaNotes,
            signed: vals.signed,
            odometerKm: vals.odometerKm,
            fuelLevel: vals.fuelLevel || undefined,
            sharedVia: sharedVia.length ? sharedVia : undefined,
            creatorName: user.name,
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
              <Textarea
                label="Media notes (photos / videos)"
                hint="File upload to S3/Cloudinary comes with backend integration"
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
          {mutation.isPending ? 'Saving…' : 'Save inspection'}
        </Button>
      </form>
    </div>
  )
}
