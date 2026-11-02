import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import {
  createInvoice,
  getAccountingSummary,
  listInvoices,
  recordInvoicePayment,
} from '@/shared/api/adminApi'
import { listCustomers, listRepairOrders } from '@/shared/api/workshopApi'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { formatCurrency, formatDate } from '@/shared/utils/format'
import { Textarea } from '@/shared/components/ui/Textarea'
import { INVOICE_TYPE_OPTIONS, PAYMENT_METHOD_OPTIONS } from '@/shared/data/formOptions'
import { getApiErrorMessage } from '@/shared/api/http'
import { useState } from 'react'

export function AccountingPage() {
  const qc = useQueryClient()
  const [error, setError] = useState('')
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null)

  const { data: summary } = useQuery({ queryKey: ['accounting-summary'], queryFn: getAccountingSummary })
  const { data: invoices = [], isLoading } = useQuery({ queryKey: ['invoices'], queryFn: listInvoices })
  const { data: customers = [] } = useQuery({ queryKey: ['customers', ''], queryFn: () => listCustomers('') })
  const { data: repairOrders = [] } = useQuery({ queryKey: ['repair-orders'], queryFn: () => listRepairOrders('') })

  const invoiceForm = useForm({
    defaultValues: {
      customerId: '',
      repairOrderId: '',
      laborTotal: 0,
      partsTotal: 0,
      taxAmount: 0,
      discountAmount: 0,
      invoiceType: 'service',
      taxRate: 15,
      dueDate: '',
      notes: '',
    },
  })

  const payForm = useForm({ defaultValues: { amount: 0, method: 'cash', reference: '' } })

  const createInv = useMutation({
    mutationFn: createInvoice,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      qc.invalidateQueries({ queryKey: ['accounting-summary'] })
      invoiceForm.reset()
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const pay = useMutation({
    mutationFn: ({ id, ...body }: { id: string; amount: number; method: string; reference?: string }) =>
      recordInvoicePayment(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      qc.invalidateQueries({ queryKey: ['accounting-summary'] })
      setPayInvoiceId(null)
      payForm.reset()
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const fillFromRo = (roId: string) => {
    const ro = repairOrders.find((r) => r.id === roId)
    if (!ro) return
    const laborTotal = ro.laborLines.reduce((s, l) => s + l.amount, 0)
    const partsTotal = ro.partLines.reduce((s, p) => s + p.amount, 0)
    invoiceForm.setValue('customerId', ro.customerId)
    invoiceForm.setValue('repairOrderId', roId)
    invoiceForm.setValue('laborTotal', laborTotal)
    invoiceForm.setValue('partsTotal', partsTotal)
  }

  return (
    <div>
      <PageHeader title="Accounting" subtitle="Invoices, payments, and branch financial summary." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card title="Revenue">
          <p className="text-2xl font-semibold">{formatCurrency(summary?.revenue ?? 0)}</p>
        </Card>
        <Card title="Collected">
          <p className="text-2xl font-semibold">{formatCurrency(summary?.collected ?? 0)}</p>
        </Card>
        <Card title="Outstanding">
          <p className="text-2xl font-semibold">{formatCurrency(summary?.outstanding ?? 0)}</p>
        </Card>
        <Card title="Invoices">
          <p className="text-2xl font-semibold">{summary?.invoiceCount ?? 0}</p>
        </Card>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card title="Create invoice">
          <form
            className="space-y-3"
            onSubmit={invoiceForm.handleSubmit((vals) =>
              createInv.mutate({
                customerId: vals.customerId,
                repairOrderId: vals.repairOrderId || undefined,
                laborTotal: Number(vals.laborTotal),
                partsTotal: Number(vals.partsTotal),
                taxAmount: Number(vals.taxAmount),
                discountAmount: Number(vals.discountAmount),
                invoiceType: vals.invoiceType || undefined,
                taxRate: vals.taxRate ? Number(vals.taxRate) : undefined,
                dueDate: vals.dueDate || undefined,
                notes: vals.notes || undefined,
              }),
            )}
          >
            <Select
              label="Repair order (optional)"
              options={[
                { value: '', label: 'Manual totals' },
                ...repairOrders.map((r) => ({ value: r.id, label: r.roNumber })),
              ]}
              {...invoiceForm.register('repairOrderId', {
                onChange: (e) => fillFromRo(e.target.value),
              })}
            />
            <Select label="Invoice type" options={INVOICE_TYPE_OPTIONS} {...invoiceForm.register('invoiceType')} />
            <Select
              label="Customer"
              options={[
                { value: '', label: 'Select customer' },
                ...customers.map((c) => ({ value: c.id, label: `${c.customerNumber} — ${c.firstName}` })),
              ]}
              {...invoiceForm.register('customerId', { required: true })}
            />
            <Input label="Due date" type="date" {...invoiceForm.register('dueDate')} />
            <div className="grid grid-cols-2 gap-2">
              <Input label="Labor total" type="number" {...invoiceForm.register('laborTotal')} />
              <Input label="Parts total" type="number" {...invoiceForm.register('partsTotal')} />
              <Input label="Tax amount" type="number" {...invoiceForm.register('taxAmount')} />
              <Input label="Tax rate %" type="number" step="0.1" {...invoiceForm.register('taxRate')} />
              <Input label="Discount" type="number" {...invoiceForm.register('discountAmount')} />
            </div>
            <Textarea label="Notes" {...invoiceForm.register('notes')} />
            {error && <p className="text-sm text-danger-500">{error}</p>}
            <Button type="submit" disabled={createInv.isPending}>
              Create invoice
            </Button>
          </form>
        </Card>

        {payInvoiceId && (
          <Card title="Record payment">
            <form
              className="space-y-3"
              onSubmit={payForm.handleSubmit((vals) =>
                pay.mutate({
                  id: payInvoiceId,
                  amount: Number(vals.amount),
                  method: vals.method,
                  reference: vals.reference,
                }),
              )}
            >
              <Input label="Amount" type="number" step="0.01" {...payForm.register('amount')} />
              <Select label="Method" options={PAYMENT_METHOD_OPTIONS} {...payForm.register('method')} />
              <Input label="Reference" {...payForm.register('reference')} />
              <div className="flex gap-2">
                <Button type="submit" disabled={pay.isPending}>
                  Post payment
                </Button>
                <Button type="button" variant="secondary" onClick={() => setPayInvoiceId(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-steel-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-steel-50 text-xs tracking-wide text-steel-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Invoice</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Paid</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100">
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-steel-500">
                  Loading…
                </td>
              </tr>
            )}
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td className="px-4 py-3">
                  <p className="font-mono font-medium">{inv.invoiceNumber}</p>
                  <p className="text-xs text-steel-500">{formatDate(inv.createdAt)}</p>
                </td>
                <td className="px-4 py-3">{formatCurrency(inv.totalAmount)}</td>
                <td className="px-4 py-3">{formatCurrency(inv.paidAmount)}</td>
                <td className="px-4 py-3">
                  <Badge tone={inv.status === 'paid' ? 'green' : inv.status === 'partial' ? 'amber' : 'slate'}>
                    {inv.status}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  {inv.status !== 'paid' && (
                    <Button size="sm" variant="secondary" onClick={() => setPayInvoiceId(inv.id)}>
                      Payment
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
