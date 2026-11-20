import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Pencil } from 'lucide-react'
import {
  createSupplier,
  deleteSupplier,
  listSuppliers,
  updateSupplier,
} from '@/shared/api/adminApi'
import { usePermissions } from '@/shared/hooks/usePermissions'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Button } from '@/shared/components/ui/Button'
import { formatCurrency } from '@/shared/utils/format'
import { getApiErrorMessage } from '@/shared/api/http'
import { useState } from 'react'

type SupplierFormValues = {
  name: string
  type: string
  phone: string
  email: string
  creditLimit: number
  contactPerson: string
  address: string
  taxNumber: string
  paymentTermsDays: number
  notes: string
}

const emptyForm: SupplierFormValues = {
  name: '',
  type: 'cash',
  phone: '',
  email: '',
  creditLimit: 0,
  contactPerson: '',
  address: '',
  taxNumber: '',
  paymentTermsDays: 30,
  notes: '',
}

function toPayload(vals: SupplierFormValues, pendingAmount?: number) {
  return {
    name: vals.name,
    type: vals.type,
    phone: vals.phone,
    email: vals.email,
    creditLimit: Number(vals.creditLimit),
    ...(pendingAmount !== undefined ? { pendingAmount } : { pendingAmount: 0 }),
    contactPerson: vals.contactPerson || undefined,
    address: vals.address || undefined,
    taxNumber: vals.taxNumber || undefined,
    paymentTermsDays: vals.paymentTermsDays ? Number(vals.paymentTermsDays) : undefined,
    notes: vals.notes || undefined,
  }
}

export function SuppliersPage() {
  const qc = useQueryClient()
  const { can } = usePermissions()
  const canWrite = can('suppliers:write')
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const { data: suppliers = [], isLoading } = useQuery({
    queryKey: ['suppliers'],
    queryFn: listSuppliers,
  })

  const form = useForm<SupplierFormValues>({ defaultValues: emptyForm })

  const create = useMutation({
    mutationFn: createSupplier,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['suppliers'] })
      form.reset(emptyForm)
      setEditingId(null)
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const remove = useMutation({
    mutationFn: deleteSupplier,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['suppliers'] })
      if (editingId) cancelForm()
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const update = useMutation({
    mutationFn: ({ id, vals, pendingAmount }: { id: string; vals: SupplierFormValues; pendingAmount: number }) =>
      updateSupplier(id, toPayload(vals, pendingAmount)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['suppliers'] })
      form.reset(emptyForm)
      setEditingId(null)
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const startEdit = (s: (typeof suppliers)[number]) => {
    setEditingId(s.id)
    setError('')
    form.reset({
      name: s.name,
      type: s.type,
      phone: s.phone ?? '',
      email: s.email ?? '',
      creditLimit: s.creditLimit,
      contactPerson: s.contactPerson ?? '',
      address: s.address ?? '',
      taxNumber: s.taxNumber ?? '',
      paymentTermsDays: s.paymentTermsDays ?? 30,
      notes: s.notes ?? '',
    })
  }

  const cancelForm = () => {
    setEditingId(null)
    setError('')
    form.reset(emptyForm)
  }

  return (
    <div>
      <PageHeader title="Suppliers" subtitle="Cash and credit suppliers for parts purchasing." />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="overflow-hidden rounded-lg border border-steel-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-steel-50 text-xs tracking-wide text-steel-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Supplier</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Credit limit</th>
                <th className="px-4 py-3 font-medium">Pending</th>
                {canWrite && <th className="px-4 py-3 font-medium text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-steel-100">
              {isLoading && (
                <tr>
                  <td colSpan={canWrite ? 5 : 4} className="px-4 py-8 text-steel-500">
                    Loading…
                  </td>
                </tr>
              )}
              {suppliers.map((s) => (
                <tr key={s.id} className={editingId === s.id ? 'bg-steel-50/80' : undefined}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-steel-500">{s.phone || s.email || '—'}</p>
                  </td>
                  <td className="px-4 py-3">{s.type}</td>
                  <td className="px-4 py-3">{formatCurrency(s.creditLimit)}</td>
                  <td className="px-4 py-3">{formatCurrency(s.pendingAmount)}</td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant={editingId === s.id ? 'primary' : 'secondary'}
                        onClick={() => (editingId === s.id ? cancelForm() : startEdit(s))}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {editingId === s.id ? 'Cancel' : 'Edit'}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={remove.isPending}
                        onClick={() => {
                          if (confirm(`Delete supplier ${s.name}?`)) remove.mutate(s.id)
                        }}
                      >
                        Delete
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {canWrite && (
          <Card title={editingId ? 'Edit supplier' : 'Add supplier'}>
            <form
              className="space-y-3"
              onSubmit={form.handleSubmit((vals) => {
                if (editingId) {
                  const row = suppliers.find((s) => s.id === editingId)
                  update.mutate({
                    id: editingId,
                    vals,
                    pendingAmount: row?.pendingAmount ?? 0,
                  })
                } else {
                  create.mutate(toPayload(vals))
                }
              })}
            >
              <Input label="Name" {...form.register('name', { required: true })} />
              <Input label="Type (cash/credit)" {...form.register('type')} />
              <Input label="Contact person" {...form.register('contactPerson')} />
              <Input label="Phone" {...form.register('phone')} />
              <Input label="Email" {...form.register('email')} />
              <Textarea label="Address" className="min-h-[72px]" {...form.register('address')} />
              <Input label="Tax number" {...form.register('taxNumber')} />
              <Input label="Payment terms (days)" type="number" {...form.register('paymentTermsDays')} />
              <Input label="Credit limit" type="number" {...form.register('creditLimit')} />
              <Textarea label="Notes" {...form.register('notes')} />
              {error && <p className="text-sm text-danger-500">{error}</p>}
              <div className="flex gap-2">
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={create.isPending || update.isPending}
                >
                  {editingId
                    ? update.isPending
                      ? 'Saving…'
                      : 'Save changes'
                    : create.isPending
                      ? 'Creating…'
                      : 'Create supplier'}
                </Button>
                {editingId && (
                  <Button type="button" variant="secondary" onClick={cancelForm}>
                    Clear
                  </Button>
                )}
              </div>
            </form>
          </Card>
        )}
      </div>
    </div>
  )
}
