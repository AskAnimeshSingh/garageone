import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createPart, getPart, listSuppliers, updatePart } from '@/shared/api/adminApi'
import { PART_CATEGORY_OPTIONS, STOCK_LOCATION_OPTIONS } from '@/shared/data/formOptions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Button } from '@/shared/components/ui/Button'
import { getApiErrorMessage } from '@/shared/api/http'

type FormValues = {
  name: string
  partNumber: string
  description: string
  category: string
  brand: string
  barcode: string
  unit: string
  purchasePrice: number
  profitPercent: number
  taxRate: number
  quantity: number
  minReorderQty: number
  maxStock: number | undefined
  location: string
  binLocation: string
  supplierId: string
  serialTracked: boolean
  batchTracked: boolean
}

const emptyDefaults: FormValues = {
  name: '',
  partNumber: '',
  description: '',
  category: '',
  brand: '',
  barcode: '',
  unit: 'pcs',
  purchasePrice: 0,
  profitPercent: 15,
  taxRate: 0,
  quantity: 0,
  minReorderQty: 5,
  maxStock: undefined,
  location: 'STORE',
  binLocation: '',
  supplierId: '',
  serialTracked: false,
  batchTracked: false,
}

function buildPayload(vals: FormValues) {
  const purchase = Number(vals.purchasePrice)
  const profit = Number(vals.profitPercent)
  const sellingPrice = purchase * (1 + profit / 100)
  return {
    name: vals.name,
    partNumber: vals.partNumber,
    description: vals.description,
    category: vals.category || undefined,
    brand: vals.brand || undefined,
    barcode: vals.barcode || undefined,
    unit: vals.unit || undefined,
    purchasePrice: purchase,
    profitPercent: profit,
    profitAmount: sellingPrice - purchase,
    sellingPrice,
    taxRate: vals.taxRate ? Number(vals.taxRate) : undefined,
    quantity: Number(vals.quantity),
    minReorderQty: Number(vals.minReorderQty),
    maxStock: vals.maxStock ? Number(vals.maxStock) : undefined,
    location: vals.location,
    binLocation: vals.binLocation || undefined,
    serialTracked: vals.serialTracked,
    batchTracked: vals.batchTracked,
    supplierId: vals.supplierId || undefined,
  }
}

export function PartFormPage() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [error, setError] = useState('')
  const { data: suppliers = [] } = useQuery({ queryKey: ['suppliers'], queryFn: listSuppliers })

  const { data: existing, isLoading } = useQuery({
    queryKey: ['part', id],
    queryFn: () => getPart(id!),
    enabled: isEdit,
  })

  const form = useForm<FormValues>({ defaultValues: emptyDefaults })

  useEffect(() => {
    if (!existing) return
    form.reset({
      name: existing.name,
      partNumber: existing.partNumber,
      description: existing.description ?? '',
      category: existing.category ?? '',
      brand: existing.brand ?? '',
      barcode: existing.barcode ?? '',
      unit: existing.unit ?? 'pcs',
      purchasePrice: existing.purchasePrice,
      profitPercent: existing.profitPercent ?? 15,
      taxRate: existing.taxRate ?? 0,
      quantity: existing.quantity,
      minReorderQty: existing.minReorderQty,
      maxStock: existing.maxStock,
      location: existing.location ?? 'STORE',
      binLocation: existing.binLocation ?? '',
      supplierId: existing.supplierId ?? '',
      serialTracked: existing.serialTracked ?? false,
      batchTracked: existing.batchTracked ?? false,
    })
  }, [existing, form])

  const purchasePrice = form.watch('purchasePrice')
  const profitPercent = form.watch('profitPercent')
  const sellingPreview =
    Number(purchasePrice || 0) * (1 + Number(profitPercent || 0) / 100)

  const mutation = useMutation({
    mutationFn: (vals: FormValues) => {
      const payload = buildPayload(vals)
      return isEdit ? updatePart(id!, payload) : createPart(payload)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['parts'] })
      if (isEdit) void qc.invalidateQueries({ queryKey: ['part', id] })
      navigate('/parts')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  if (isEdit && isLoading) {
    return <p className="text-sm text-steel-500">Loading part…</p>
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit spare part' : 'New spare part'}
        subtitle="Add inventory with purchase price and reorder level."
        actions={
          <Link to="/parts">
            <Button variant="secondary">Cancel</Button>
          </Link>
        }
      />
      <form
        className="max-w-3xl space-y-4"
        onSubmit={form.handleSubmit((vals) => {
          setError('')
          mutation.mutate(vals)
        })}
      >
        <Card title="Identity">
          <div className="space-y-4">
            <Input label="Name" {...form.register('name', { required: true })} />
            <Input label="Part number" {...form.register('partNumber', { required: true })} />
            <Select label="Category" options={PART_CATEGORY_OPTIONS} {...form.register('category')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Brand" {...form.register('brand')} />
              <Input label="Barcode" {...form.register('barcode')} />
              <Input label="Unit" {...form.register('unit')} hint="e.g. pcs, L, set" />
            </div>
            <Textarea label="Description" {...form.register('description')} />
          </div>
        </Card>

        <Card title="Pricing">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Purchase price" type="number" step="0.01" {...form.register('purchasePrice')} />
            <Input label="Profit %" type="number" {...form.register('profitPercent')} />
            <Input label="Tax rate %" type="number" step="0.1" {...form.register('taxRate')} />
            <div className="flex flex-col justify-end pb-2">
              <p className="text-xs text-steel-500">Computed selling price</p>
              <p className="text-lg font-semibold">{sellingPreview.toFixed(2)}</p>
            </div>
          </div>
        </Card>

        <Card title="Stock & warehouse">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={isEdit ? 'Quantity on hand' : 'Initial qty'}
              type="number"
              {...form.register('quantity')}
            />
            <Input label="Min reorder qty" type="number" {...form.register('minReorderQty')} />
            <Input label="Max stock" type="number" {...form.register('maxStock')} />
            <Select label="Location" options={STOCK_LOCATION_OPTIONS} {...form.register('location')} />
            <Input label="Bin location" {...form.register('binLocation')} />
            <Select
              label="Supplier"
              options={[
                { value: '', label: '— None —' },
                ...suppliers.map((s) => ({ value: s.id, label: s.name })),
              ]}
              {...form.register('supplierId')}
            />
          </div>
        </Card>

        <Card title="Tracking flags">
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" {...form.register('serialTracked')} />
              Serial tracked
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" {...form.register('batchTracked')} />
              Batch tracked
            </label>
          </div>
        </Card>

        {error && <p className="text-sm text-danger-500">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Save part'}
          </Button>
          <Button type="button" variant="secondary" onClick={() => navigate('/parts')}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}
