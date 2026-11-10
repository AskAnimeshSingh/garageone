import { useEffect, useMemo, useRef, useState } from 'react'
import { useFieldArray, useForm, type Resolver } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  createRepairOrder,
  listBookings,
  listCustomers,
  listRepairOrders,
  listVehicles,
} from '@/shared/api/workshopApi'
import { listParts } from '@/shared/api/adminApi'
import { listLaborCatalog } from '@/shared/api/platformApi'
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
import { Badge } from '@/shared/components/ui/Badge'
import { useAuthStore } from '@/shared/stores/authStore'
import { calcLinesTotal, formatCurrency, formatDate, fullName, uid } from '@/shared/utils/format'
import { PAYMENT_TYPE_LABELS, type Customer, type RepairOrder } from '@/shared/types'
import type { SparePart } from '@/shared/types/admin'
import { Plus, Search, Trash2, Wand2 } from 'lucide-react'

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
  customerId: z.string().min(1, 'Select a customer'),
  vehicleId: z.string().min(1, 'Select a vehicle'),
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

type LaborCatalogItem = {
  id: string
  code: string
  name: string
  category: string
  durationMin: number
  laborRate: number
  taxRate: number
  isActive: boolean
}

/** Soft packages — apply only when user clicks (never auto-dump lines). */
const SERVICE_PACKAGES: Record<
  string,
  {
    label: string
    reminderMonths?: number
    durationHours: number
    laborCodes: string[]
    partKeywords: string[]
  }
> = {
  periodic: {
    label: 'Periodic service package',
    reminderMonths: 6,
    durationHours: 2,
    laborCodes: ['OIL-CHG'],
    partKeywords: ['oil', 'filter'],
  },
  diagnostics: {
    label: 'Diagnostics package',
    durationHours: 1.5,
    laborCodes: ['DIAG'],
    partKeywords: [],
  },
  mechanical: {
    label: 'Brake inspection package',
    durationHours: 2,
    laborCodes: ['BRAKE-INSP'],
    partKeywords: ['brake', 'pad'],
  },
}

function hoursFromDuration(min: number) {
  return Math.round((min / 60) * 100) / 100 || 1
}

function defaultPromisedAt(hoursFromNow: number) {
  const d = new Date()
  d.setHours(d.getHours() + hoursFromNow)
  // datetime-local value
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function paymentDefaultForCustomer(c?: Customer | null): FormValues['paymentType'] {
  if (!c) return 'cash'
  if (c.type === 'fleet' || c.type === 'corporate') return 'credit'
  if ((c.creditLimit ?? 0) > 0) return 'credit'
  return 'cash'
}

function matchQuery(hay: string, q: string) {
  return hay.toLowerCase().includes(q.toLowerCase())
}

export function RepairOrderFormPage() {
  const [params] = useSearchParams()
  const user = useAuthStore((s) => s.user)!
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [wipMsg, setWipMsg] = useState('')
  const [hintMsg, setHintMsg] = useState('')
  const [apiError, setApiError] = useState('')
  const [lookup, setLookup] = useState('')
  const [lookupOpen, setLookupOpen] = useState(false)
  const [laborPick, setLaborPick] = useState('')
  const [partSearch, setPartSearch] = useState('')
  const [partSearchOpen, setPartSearchOpen] = useState(false)
  const [partTargetIndex, setPartTargetIndex] = useState<number | null>(null)
  const bookingPrefillDone = useRef(false)
  const lookupBoxRef = useRef<HTMLDivElement>(null)

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => listCustomers(),
  })
  const { data: vehicles = [] } = useQuery({
    queryKey: ['vehicles'],
    queryFn: () => listVehicles(),
  })
  const { data: parts = [] } = useQuery({ queryKey: ['parts'], queryFn: listParts })
  const { data: laborCatalog = [] } = useQuery({
    queryKey: ['catalog', 'labor'],
    queryFn: listLaborCatalog,
  })
  const { data: repairOrders = [] } = useQuery({
    queryKey: ['repair-orders'],
    queryFn: () => listRepairOrders(),
  })
  const { data: bookings = [] } = useQuery({
    queryKey: ['bookings'],
    queryFn: listBookings,
  })

  const catalog = (laborCatalog as LaborCatalogItem[]).filter((l) => l.isActive !== false)
  const inventory = parts as SparePart[]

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
  const vehicleId = form.watch('vehicleId')
  const serviceType = form.watch('serviceType')
  const customerWaiting = form.watch('customerWaiting')
  const values = form.watch()

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null
  const selectedVehicle = vehicles.find((v) => v.id === vehicleId) ?? null
  const customerVehicles = vehicles.filter((v) => v.customerId === customerId)

  const openWip = useMemo(
    () =>
      vehicleId
        ? repairOrders.filter(
            (r) => r.vehicleId === vehicleId && r.status !== 'delivered',
          )
        : [],
    [repairOrders, vehicleId],
  )

  const lastJob = useMemo(() => {
    if (!vehicleId) return null
    return (
      [...repairOrders]
        .filter((r) => r.vehicleId === vehicleId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
    )
  }, [repairOrders, vehicleId])

  const laborWithAmount = values.laborLines.map((l) => ({
    ...l,
    amount: Number(l.hours || 0) * Number(l.rate || 0),
  }))
  const partsWithAmount = values.partLines.map((p) => ({
    ...p,
    amount: Number(p.qty || 0) * Number(p.unitPrice || 0),
  }))
  const totals = calcLinesTotal(
    laborWithAmount,
    partsWithAmount,
    Number(values.discountPercent || 0),
  )

  const lookupHits = useMemo(() => {
    const q = lookup.trim()
    if (q.length < 2) return [] as Array<{
      kind: 'customer' | 'vehicle'
      id: string
      customerId: string
      vehicleId?: string
      title: string
      subtitle: string
    }>
    const hits: Array<{
      kind: 'customer' | 'vehicle'
      id: string
      customerId: string
      vehicleId?: string
      title: string
      subtitle: string
    }> = []

    for (const v of vehicles) {
      if (
        matchQuery(v.plateNumber, q) ||
        matchQuery(v.chassis, q) ||
        matchQuery(`${v.manufacturer} ${v.model}`, q)
      ) {
        const c = customers.find((x) => x.id === v.customerId)
        hits.push({
          kind: 'vehicle',
          id: `v-${v.id}`,
          customerId: v.customerId,
          vehicleId: v.id,
          title: `${v.plateNumber} · ${v.manufacturer} ${v.model}`,
          subtitle: c
            ? `${fullName(c.firstName, c.secondName)} · ${c.mobile}`
            : 'Vehicle',
        })
      }
    }
    for (const c of customers) {
      if (
        matchQuery(c.mobile, q) ||
        matchQuery(c.whatsapp, q) ||
        matchQuery(c.customerNumber, q) ||
        matchQuery(fullName(c.firstName, c.secondName), q) ||
        matchQuery(c.companyName ?? '', q)
      ) {
        hits.push({
          kind: 'customer',
          id: `c-${c.id}`,
          customerId: c.id,
          title: `${fullName(c.firstName, c.secondName)} · ${c.mobile}`,
          subtitle: `${c.customerNumber} · ${c.type}`,
        })
      }
    }
    return hits.slice(0, 12)
  }, [lookup, customers, vehicles])

  const partHits = useMemo(() => {
    const q = partSearch.trim()
    if (q.length < 1) return [] as SparePart[]
    return inventory
      .filter(
        (p) =>
          matchQuery(p.partNumber, q) ||
          matchQuery(p.name, q) ||
          matchQuery(p.barcode ?? '', q) ||
          matchQuery(p.category ?? '', q),
      )
      .slice(0, 8)
  }, [partSearch, inventory])

  // Close lookup on outside click
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!lookupBoxRef.current?.contains(e.target as Node)) setLookupOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  // Customer selected → payment default + auto-pick sole vehicle
  useEffect(() => {
    if (!selectedCustomer) return
    form.setValue('paymentType', paymentDefaultForCustomer(selectedCustomer))
    if (!vehicleId && customerVehicles.length === 1) {
      form.setValue('vehicleId', customerVehicles[0].id)
    }
  }, [selectedCustomer?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Vehicle selected → mileage + WIP hint
  useEffect(() => {
    if (!selectedVehicle) {
      setWipMsg('')
      return
    }
    if (selectedVehicle.mileageKm != null && !form.getValues('odometerIn')) {
      form.setValue('odometerIn', selectedVehicle.mileageKm)
    }
    if (selectedVehicle.customerId && selectedVehicle.customerId !== customerId) {
      form.setValue('customerId', selectedVehicle.customerId)
    }
    if (openWip.length) {
      setWipMsg(
        `WIP: this vehicle already has ${openWip.length} open job(s): ${openWip
          .map((r) => r.roNumber)
          .join(', ')}`,
      )
    } else {
      setWipMsg('')
    }
  }, [selectedVehicle?.id, openWip.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // Customer waiting → nudge priority
  useEffect(() => {
    if (customerWaiting && form.getValues('priority') === 'normal') {
      form.setValue('priority', 'high')
    }
  }, [customerWaiting]) // eslint-disable-line react-hooks/exhaustive-deps

  // Warranty / back job toggles
  useEffect(() => {
    if (values.isWarranty) form.setValue('paymentType', 'internal')
    if (values.isBackJob) form.setValue('paymentType', 'back_job')
  }, [values.isWarranty, values.isBackJob]) // eslint-disable-line react-hooks/exhaustive-deps

  // Prefill from booking once
  useEffect(() => {
    const bookingId = params.get('bookingId')
    if (!bookingId || bookingPrefillDone.current || !bookings.length) return
    const booking = bookings.find((b) => b.id === bookingId)
    if (!booking) return
    bookingPrefillDone.current = true
    form.setValue('customerId', booking.customerId)
    form.setValue('vehicleId', booking.vehicleId)
    if (booking.serviceType) form.setValue('serviceType', booking.serviceType)
    if (booking.priority) form.setValue('priority', booking.priority)
    if (booking.bayNumber) form.setValue('bayNumber', booking.bayNumber)
    if (booking.odometerKm != null) form.setValue('odometerIn', booking.odometerKm)
    if (booking.notes) form.setValue('complaints', booking.notes)
    form.setValue(
      'checkInNotes',
      `From booking ${booking.bookingNumber} · ${booking.date} ${booking.time}`,
    )
    const hours = (booking.estimatedDurationMin ?? 120) / 60
    form.setValue('promisedDeliveryAt', defaultPromisedAt(Math.max(1, hours)))
    setHintMsg(`Prefilled from booking ${booking.bookingNumber}`)
    setLookup('')
  }, [bookings, params, form])

  function selectCustomerVehicle(customerIdNext: string, vehicleIdNext?: string) {
    form.setValue('customerId', customerIdNext, { shouldValidate: true })
    form.setValue('vehicleId', vehicleIdNext ?? '', { shouldValidate: true })
    setLookup('')
    setLookupOpen(false)
  }

  function applyLaborItem(item: LaborCatalogItem, index?: number) {
    const row = {
      description: item.name,
      hours: hoursFromDuration(item.durationMin),
      rate: item.laborRate,
      laborCode: item.code,
      serviceCategory: item.category || '',
    }
    if (index != null && index >= 0) {
      form.setValue(`laborLines.${index}.description`, row.description)
      form.setValue(`laborLines.${index}.hours`, row.hours)
      form.setValue(`laborLines.${index}.rate`, row.rate)
      form.setValue(`laborLines.${index}.laborCode`, row.laborCode)
      form.setValue(`laborLines.${index}.serviceCategory`, row.serviceCategory)
    } else {
      // Replace empty first line if blank, else append
      const first = form.getValues('laborLines.0')
      if (laborArray.fields.length === 1 && !first?.description) {
        form.setValue('laborLines.0', row)
      } else {
        laborArray.append(row)
      }
    }
    setLaborPick('')
    setHintMsg(`Labor “${item.code}” applied from catalog`)
  }

  function applyPart(part: SparePart, index?: number) {
    const row = {
      partNumber: part.partNumber,
      partName: part.name,
      qty: 1,
      unitPrice: part.sellingPrice,
      warehouseLocation: part.location || '',
    }
    const target = index ?? partTargetIndex
    if (target != null && target >= 0) {
      form.setValue(`partLines.${target}.partNumber`, row.partNumber)
      form.setValue(`partLines.${target}.partName`, row.partName)
      form.setValue(`partLines.${target}.unitPrice`, row.unitPrice)
      form.setValue(`partLines.${target}.warehouseLocation`, row.warehouseLocation)
      if (!form.getValues(`partLines.${target}.qty`)) {
        form.setValue(`partLines.${target}.qty`, 1)
      }
    } else {
      partArray.append(row)
    }
    setPartSearch('')
    setPartSearchOpen(false)
    setPartTargetIndex(null)
    const low =
      part.minReorderQty > 0 && part.quantity <= part.minReorderQty
        ? ` · low stock (${part.quantity} on hand)`
        : part.quantity < 1
          ? ' · out of stock'
          : ` · ${part.quantity} on hand`
    setHintMsg(`Part ${part.partNumber} filled from inventory${low}`)
  }

  function applyPackage(type: string) {
    const pkg = SERVICE_PACKAGES[type]
    if (!pkg) {
      setHintMsg('No package defined for this service type')
      return
    }
    form.setValue('serviceType', type)
    if (pkg.reminderMonths) form.setValue('serviceReminderMonths', pkg.reminderMonths)
    if (!form.getValues('promisedDeliveryAt')) {
      form.setValue('promisedDeliveryAt', defaultPromisedAt(pkg.durationHours))
    }

    for (const code of pkg.laborCodes) {
      const item = catalog.find((l) => l.code.toLowerCase() === code.toLowerCase())
      if (item) applyLaborItem(item)
      else {
        laborArray.append({
          description: code,
          hours: 1,
          rate: 120,
          laborCode: code,
          serviceCategory: type,
        })
      }
    }

    for (const kw of pkg.partKeywords) {
      const part = inventory.find(
        (p) =>
          matchQuery(p.name, kw) ||
          matchQuery(p.category ?? '', kw) ||
          matchQuery(p.partNumber, kw),
      )
      if (part) applyPart(part)
    }
    setHintMsg(`${pkg.label} applied — review lines before saving`)
  }

  function applyLastJob(job: RepairOrder) {
    form.setValue('serviceType', job.serviceType || 'general')
    form.setValue('priority', job.priority || 'normal')
    form.setValue('complaints', job.complaints || '')
    form.setValue('discountPercent', job.discountPercent || 0)
    form.setValue('isWarranty', Boolean(job.isWarranty))
    form.setValue('isBackJob', Boolean(job.isBackJob))
    if (job.serviceReminderMonths != null) {
      form.setValue('serviceReminderMonths', job.serviceReminderMonths)
    }
    form.setValue(
      'laborLines',
      job.laborLines.length
        ? job.laborLines.map((l) => ({
            description: l.description,
            hours: l.hours,
            rate: l.rate,
            laborCode: l.laborCode ?? '',
            serviceCategory: l.serviceCategory ?? '',
          }))
        : [{ description: '', hours: 1, rate: 120, laborCode: '', serviceCategory: '' }],
    )
    form.setValue(
      'partLines',
      job.partLines.map((p) => ({
        partNumber: p.partNumber,
        partName: p.partName,
        qty: p.qty,
        unitPrice: p.unitPrice,
        warehouseLocation: p.warehouseLocation ?? '',
      })),
    )
    setHintMsg(`Copied lines from ${job.roNumber} — edit as needed`)
  }

  const mutation = useMutation({
    mutationFn: createRepairOrder,
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['repair-orders'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      if (result.wipWarnings.length) {
        setWipMsg(
          `Duplicate / WIP warning: unfinished jobs ${result.wipWarnings
            .map((w) => w.roNumber)
            .join(', ')}`,
        )
      }
      navigate(`/repair-orders/${result.repairOrder.id}`)
    },
    onError: (e: Error) => setApiError(e.message),
  })

  const activePackage = SERVICE_PACKAGES[serviceType]

  return (
    <div>
      <PageHeader
        title="Create repair order"
        subtitle="Search plate/mobile, autofill customer & vehicle, then pull labor/parts from catalog."
        actions={
          <Link to="/repair-orders">
            <Button variant="secondary">Cancel</Button>
          </Link>
        }
      />

      {wipMsg && (
        <div className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {wipMsg}
        </div>
      )}
      {hintMsg && (
        <div className="mb-3 rounded-md border border-sky-200 bg-sky-50 px-4 py-2 text-sm text-sky-900">
          {hintMsg}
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
        <Card title="Find customer / vehicle">
          <div ref={lookupBoxRef} className="relative">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-steel-400" />
              <input
                value={lookup}
                onChange={(e) => {
                  setLookup(e.target.value)
                  setLookupOpen(true)
                }}
                onFocus={() => setLookupOpen(true)}
                placeholder="Search plate, chassis, mobile, customer #, or name…"
                className="h-11 w-full rounded-md border border-steel-200 bg-white pr-3 pl-9 text-sm outline-none focus:border-steel-500 focus:ring-2 focus:ring-steel-200"
              />
            </div>
            {lookupOpen && lookupHits.length > 0 && (
              <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-steel-200 bg-white shadow-lg">
                {lookupHits.map((hit) => (
                  <li key={hit.id}>
                    <button
                      type="button"
                      className="flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-steel-50"
                      onClick={() =>
                        selectCustomerVehicle(hit.customerId, hit.vehicleId)
                      }
                    >
                      <span className="font-medium text-steel-900">{hit.title}</span>
                      <span className="text-xs text-steel-500">
                        {hit.kind === 'vehicle' ? 'Vehicle' : 'Customer'} · {hit.subtitle}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {(selectedCustomer || selectedVehicle) && (
            <div className="mt-4 grid gap-3 rounded-md border border-steel-200 bg-steel-50/60 p-3 sm:grid-cols-2">
              <div className="text-sm">
                <p className="text-xs font-semibold tracking-wide text-steel-500 uppercase">
                  Customer
                </p>
                {selectedCustomer ? (
                  <>
                    <p className="font-medium text-steel-900">
                      {fullName(selectedCustomer.firstName, selectedCustomer.secondName)}
                    </p>
                    <p className="text-steel-600">
                      {selectedCustomer.mobile}
                      {selectedCustomer.email ? ` · ${selectedCustomer.email}` : ''}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <Badge tone="slate">{selectedCustomer.type}</Badge>
                      <Badge
                        tone={selectedCustomer.status === 'active' ? 'green' : 'amber'}
                      >
                        {selectedCustomer.status}
                      </Badge>
                      {(selectedCustomer.creditLimit ?? 0) > 0 && (
                        <Badge tone="blue">
                          Credit limit {formatCurrency(selectedCustomer.creditLimit ?? 0)}
                        </Badge>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-steel-500">Not selected</p>
                )}
              </div>
              <div className="text-sm">
                <p className="text-xs font-semibold tracking-wide text-steel-500 uppercase">
                  Vehicle
                </p>
                {selectedVehicle ? (
                  <>
                    <p className="font-medium text-steel-900">
                      {selectedVehicle.manufacturer} {selectedVehicle.model} ({selectedVehicle.year})
                    </p>
                    <p className="font-mono text-steel-600">{selectedVehicle.plateNumber}</p>
                    <p className="text-xs text-steel-500">
                      Chassis {selectedVehicle.chassis}
                      {selectedVehicle.mileageKm != null
                        ? ` · ${selectedVehicle.mileageKm.toLocaleString()} km`
                        : ''}
                    </p>
                    {lastJob && (
                      <p className="mt-1 text-xs text-steel-500">
                        Last job {lastJob.roNumber} · {formatDate(lastJob.createdAt)} ·{' '}
                        {lastJob.serviceType || 'general'}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-steel-500">Not selected</p>
                )}
              </div>
            </div>
          )}

          <div className="mt-4 grid gap-4 md:grid-cols-2">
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

          {lastJob && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => applyLastJob(lastJob)}
              >
                <Wand2 className="h-3.5 w-3.5" />
                Repeat last job ({lastJob.roNumber})
              </Button>
            </div>
          )}
        </Card>

        <Card title="Check-in & tracking">
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label="Service type"
              options={SERVICE_TYPE_OPTIONS}
              {...form.register('serviceType')}
            />
            <Select label="Priority" options={PRIORITY_OPTIONS} {...form.register('priority')} />
            <Input label="Bay number" {...form.register('bayNumber')} />
            <Input label="Odometer in (km)" type="number" {...form.register('odometerIn')} />
            <Select label="Fuel level" options={FUEL_LEVEL_OPTIONS} {...form.register('fuelLevel')} />
            <Input
              label="Promised delivery"
              type="datetime-local"
              {...form.register('promisedDeliveryAt')}
            />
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
          {activePackage && (
            <div className="mt-3">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => applyPackage(serviceType)}
              >
                <Wand2 className="h-3.5 w-3.5" />
                Apply {activePackage.label}
              </Button>
            </div>
          )}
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
            <Input label="Advisor / creator" value={user.name} disabled />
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
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="h-8 max-w-[220px] rounded-md border border-steel-200 bg-white px-2 text-xs"
                value={laborPick}
                onChange={(e) => {
                  const id = e.target.value
                  setLaborPick(id)
                  const item = catalog.find((l) => l.id === id)
                  if (item) applyLaborItem(item)
                }}
              >
                <option value="">Add from catalog…</option>
                {catalog.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.code} — {l.name} ({formatCurrency(l.laborRate)})
                  </option>
                ))}
              </select>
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
            </div>
          }
        >
          <div className="space-y-3">
            {laborArray.fields.map((field, index) => (
              <div
                key={field.id}
                className="grid gap-2 md:grid-cols-[100px_140px_1fr_80px_80px_40px]"
              >
                <Input
                  placeholder="Labor code"
                  list={`labor-codes-${index}`}
                  {...form.register(`laborLines.${index}.laborCode`, {
                    onBlur: (e) => {
                      const code = e.target.value.trim()
                      if (!code) return
                      const item = catalog.find(
                        (l) => l.code.toLowerCase() === code.toLowerCase(),
                      )
                      if (item) applyLaborItem(item, index)
                    },
                  })}
                />
                <datalist id={`labor-codes-${index}`}>
                  {catalog.map((l) => (
                    <option key={l.id} value={l.code}>
                      {l.name}
                    </option>
                  ))}
                </datalist>
                <Select
                  options={LABOR_CATEGORY_OPTIONS}
                  {...form.register(`laborLines.${index}.serviceCategory`)}
                />
                <Input
                  placeholder="Description"
                  {...form.register(`laborLines.${index}.description`)}
                />
                <Input
                  type="number"
                  step="0.25"
                  placeholder="Hours"
                  {...form.register(`laborLines.${index}.hours`)}
                />
                <Input
                  type="number"
                  placeholder="Rate"
                  {...form.register(`laborLines.${index}.rate`)}
                />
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
              onClick={() => {
                partArray.append({
                  partNumber: '',
                  partName: '',
                  qty: 1,
                  unitPrice: 0,
                  warehouseLocation: '',
                })
                setPartTargetIndex(partArray.fields.length)
                setPartSearchOpen(true)
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add part
            </Button>
          }
        >
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-steel-400" />
            <input
              value={partSearch}
              onChange={(e) => {
                setPartSearch(e.target.value)
                setPartSearchOpen(true)
              }}
              onFocus={() => setPartSearchOpen(true)}
              placeholder="Search inventory by part #, name, barcode…"
              className="h-10 w-full rounded-md border border-steel-200 bg-white pr-3 pl-9 text-sm outline-none focus:border-steel-500 focus:ring-2 focus:ring-steel-200"
            />
            {partSearchOpen && partHits.length > 0 && (
              <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-steel-200 bg-white shadow-lg">
                {partHits.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-steel-50"
                      onClick={() => applyPart(p)}
                    >
                      <span>
                        <span className="font-mono text-xs">{p.partNumber}</span>
                        <span className="ml-2">{p.name}</span>
                      </span>
                      <span className="text-xs text-steel-500">
                        {formatCurrency(p.sellingPrice)} · qty {p.quantity}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {partArray.fields.length === 0 ? (
            <p className="text-sm text-steel-500">
              No parts yet. Search inventory above or apply a service package.
            </p>
          ) : (
            <div className="space-y-3">
              {partArray.fields.map((field, index) => {
                const qty = Number(values.partLines[index]?.qty || 0)
                const pn = values.partLines[index]?.partNumber || ''
                const stock = inventory.find(
                  (p) => p.partNumber.toLowerCase() === pn.toLowerCase(),
                )
                const short =
                  stock && qty > stock.quantity
                    ? `Need ${qty}, only ${stock.quantity} in stock`
                    : null
                return (
                  <div key={field.id}>
                    <div className="grid gap-2 md:grid-cols-[120px_1fr_70px_90px_130px_40px]">
                      <Input
                        placeholder="Part #"
                        {...form.register(`partLines.${index}.partNumber`, {
                          onBlur: (e) => {
                            const code = e.target.value.trim()
                            if (!code) return
                            const part = inventory.find(
                              (p) => p.partNumber.toLowerCase() === code.toLowerCase(),
                            )
                            if (part) applyPart(part, index)
                          },
                          onChange: () => setPartTargetIndex(index),
                        })}
                      />
                      <Input
                        placeholder="Part name"
                        {...form.register(`partLines.${index}.partName`)}
                      />
                      <Input
                        type="number"
                        placeholder="Qty"
                        {...form.register(`partLines.${index}.qty`)}
                      />
                      <Input
                        type="number"
                        placeholder="Price"
                        {...form.register(`partLines.${index}.unitPrice`)}
                      />
                      <Select
                        options={[
                          { value: '', label: 'Location…' },
                          ...STOCK_LOCATION_OPTIONS,
                        ]}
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
                    {short && (
                      <p className="mt-1 text-xs text-amber-700">{short}</p>
                    )}
                  </div>
                )
              })}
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
              <p className="text-lg font-semibold text-steel-950">
                {formatCurrency(totals.total)}
              </p>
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
