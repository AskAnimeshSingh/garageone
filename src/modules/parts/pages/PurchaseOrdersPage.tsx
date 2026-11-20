import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, useFieldArray } from 'react-hook-form'
import {
  createPurchaseOrder,
  deletePurchaseOrder,
  listParts,
  listPurchaseOrders,
  listSuppliers,
  receivePurchaseOrder,
} from '@/shared/api/adminApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { formatCurrency, formatDate } from '@/shared/utils/format'
import { getApiErrorMessage } from '@/shared/api/http'
import { useState } from 'react'

export function PurchaseOrdersPage() {
  const qc = useQueryClient()
  const [error, setError] = useState('')
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: listPurchaseOrders,
  })
  const { data: suppliers = [] } = useQuery({ queryKey: ['suppliers'], queryFn: listSuppliers })
  const { data: parts = [] } = useQuery({ queryKey: ['parts'], queryFn: listParts })

  const form = useForm({
    defaultValues: {
      supplierId: '',
      notes: '',
      expectedDate: '',
      taxAmount: 0,
      currency: 'SAR',
      lines: [{ sparePartId: '', qtyOrdered: 1, unitCost: 0 }],
    },
  })
  const lines = useFieldArray({ control: form.control, name: 'lines' })

  const create = useMutation({
    mutationFn: createPurchaseOrder,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchase-orders'] })
      form.reset({
        supplierId: '',
        notes: '',
        expectedDate: '',
        taxAmount: 0,
        currency: 'SAR',
        lines: [{ sparePartId: '', qtyOrdered: 1, unitCost: 0 }],
      })
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const receive = useMutation({
    mutationFn: receivePurchaseOrder,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchase-orders'] })
      qc.invalidateQueries({ queryKey: ['parts'] })
    },
  })

  const cancelPo = useMutation({
    mutationFn: deletePurchaseOrder,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['purchase-orders'] }),
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  return (
    <div>
      <PageHeader title="Purchase orders" subtitle="Order parts from suppliers and receive into stock." />

      <Card title="Create PO" className="mb-6 max-w-3xl">
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((vals) =>
            create.mutate({
              supplierId: vals.supplierId,
              notes: vals.notes,
              expectedDate: vals.expectedDate || undefined,
              taxAmount: vals.taxAmount ? Number(vals.taxAmount) : undefined,
              currency: vals.currency || undefined,
              lines: vals.lines.map((l) => ({
                sparePartId: l.sparePartId,
                qtyOrdered: Number(l.qtyOrdered),
                unitCost: Number(l.unitCost),
              })),
            }),
          )}
        >
          <Select
            label="Supplier"
            options={[
              { value: '', label: 'Select supplier' },
              ...suppliers.map((s) => ({ value: s.id, label: s.name })),
            ]}
            {...form.register('supplierId', { required: true })}
          />
          <Input label="Expected date" type="date" {...form.register('expectedDate')} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Input label="Tax amount" type="number" step="0.01" {...form.register('taxAmount')} />
            <Input label="Currency" {...form.register('currency')} />
          </div>
          <Input label="Notes" {...form.register('notes')} />
          {lines.fields.map((field, i) => (
            <div key={field.id} className="grid gap-2 sm:grid-cols-4">
              <Select
                label="Part"
                options={[
                  { value: '', label: 'Part' },
                  ...parts.map((p) => ({ value: p.id, label: p.partNumber })),
                ]}
                {...form.register(`lines.${i}.sparePartId` as const)}
              />
              <Input label="Qty" type="number" {...form.register(`lines.${i}.qtyOrdered` as const)} />
              <Input label="Unit cost" type="number" {...form.register(`lines.${i}.unitCost` as const)} />
            </div>
          ))}
          <Button type="button" variant="secondary" size="sm" onClick={() => lines.append({ sparePartId: '', qtyOrdered: 1, unitCost: 0 })}>
            Add line
          </Button>
          {error && <p className="text-sm text-danger-500">{error}</p>}
          <Button type="submit" disabled={create.isPending}>
            Create PO
          </Button>
        </form>
      </Card>

      <div className="space-y-3">
        {isLoading && <p className="text-sm text-steel-500">Loading…</p>}
        {orders.map((po) => (
          <div key={po.id} className="rounded-lg border border-steel-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono font-semibold">{po.poNumber}</p>
                <p className="text-sm text-steel-600">{po.supplierName}</p>
                <p className="text-xs text-steel-500">{formatDate(po.createdAt)} · {formatCurrency(po.totalAmount)}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={po.status === 'received' ? 'green' : 'blue'}>{po.status}</Badge>
                {po.status !== 'received' && (
                  <Button size="sm" onClick={() => receive.mutate(po.id)} disabled={receive.isPending}>
                    Receive
                  </Button>
                )}
                {(po.status === 'draft' || po.status === 'ordered') && (
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={cancelPo.isPending}
                    onClick={() => {
                      if (confirm(`Cancel PO ${po.poNumber}?`)) cancelPo.mutate(po.id)
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </div>
            <ul className="mt-3 text-sm text-steel-600">
              {po.lines.map((l) => (
                <li key={l.id}>
                  {l.partNumber} · {l.qtyOrdered} × {formatCurrency(l.unitCost)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
