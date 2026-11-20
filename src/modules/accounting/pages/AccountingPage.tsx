import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Eye, X, CheckCircle2, AlertCircle } from 'lucide-react'
import {
  createInvoice,
  createInvoiceFromRepairOrder,
  emailInvoice,
  getAccountingSummary,
  getInvoice,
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
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'
import { MediaAttachments } from '@/shared/components/media/MediaAttachments'
import type { Invoice } from '@/shared/types/admin'
import { cn } from '@/shared/utils/cn'

function statusTone(status: string) {
  if (status === 'paid') return 'green' as const
  if (status === 'partial' || status === 'posted') return 'amber' as const
  if (status === 'void') return 'red' as const
  return 'slate' as const
}

function emailTone(status?: string) {
  if (status === 'sent') return 'green' as const
  if (status === 'failed') return 'red' as const
  if (status === 'skipped') return 'amber' as const
  return 'slate' as const
}

export function AccountingPage() {
  const qc = useQueryClient()
  const workshopScope = useWorkshopScope()
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null)
  const [receiptInvoiceId, setReceiptInvoiceId] = useState<string | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [q, setQ] = useState('')

  const { data: summary } = useQuery({
    queryKey: ['accounting-summary', workshopScope],
    queryFn: getAccountingSummary,
  })
  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices', workshopScope],
    queryFn: listInvoices,
  })
  const { data: customers = [] } = useQuery({
    queryKey: ['customers', '', workshopScope],
    queryFn: () => listCustomers(''),
  })
  const { data: repairOrders = [] } = useQuery({
    queryKey: ['repair-orders', workshopScope],
    queryFn: () => listRepairOrders(''),
  })
  const detailQuery = useQuery({
    queryKey: ['invoice', viewId, workshopScope],
    queryFn: () => getInvoice(viewId!),
    enabled: Boolean(viewId),
  })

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

  const payForm = useForm({
    defaultValues: { amount: 0, method: 'cash', reference: '' },
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['invoices'] })
    void qc.invalidateQueries({ queryKey: ['accounting-summary'] })
    if (viewId) void qc.invalidateQueries({ queryKey: ['invoice', viewId] })
  }

  const createInv = useMutation({
    mutationFn: createInvoice,
    onSuccess: () => {
      invalidate()
      invoiceForm.reset()
      setMsg('Invoice created')
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const createFromRo = useMutation({
    mutationFn: (roId: string) => createInvoiceFromRepairOrder(roId, { email: true }),
    onSuccess: (inv) => {
      invalidate()
      setMsg(
        inv.emailStatus === 'sent'
          ? `Invoice ${inv.invoiceNumber} created and emailed to ${inv.emailTo || 'customer'}`
          : `Invoice ${inv.invoiceNumber} created`,
      )
      setError('')
      setViewId(inv.id)
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const pay = useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string
      amount: number
      method: string
      reference?: string
    }) => recordInvoicePayment(id, body),
    onSuccess: () => {
      invalidate()
      setPayInvoiceId(null)
      payForm.reset()
      setMsg('Payment recorded')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const sendEmail = useMutation({
    mutationFn: emailInvoice,
    onSuccess: (res) => {
      invalidate()
      setMsg(res.message)
      setError('')
    },
    onError: (e) => setError(getApiErrorMessage(e)),
  })

  const fillFromRo = (roId: string) => {
    const ro = repairOrders.find((r) => r.id === roId)
    if (!ro) return
    const laborTotal = ro.laborLines.reduce((s, l) => s + l.amount, 0)
    const partsTotal = ro.partLines.reduce((s, p) => s + p.amount, 0)
    const sub = laborTotal + partsTotal
    const discount = sub * ((ro.discountPercent || 0) / 100)
    const taxable = sub - discount
    invoiceForm.setValue('customerId', ro.customerId)
    invoiceForm.setValue('repairOrderId', roId)
    invoiceForm.setValue('laborTotal', laborTotal)
    invoiceForm.setValue('partsTotal', partsTotal)
    invoiceForm.setValue('discountAmount', Number(discount.toFixed(2)))
    invoiceForm.setValue('taxAmount', Number((taxable * 0.15).toFixed(2)))
  }

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return invoices
    return invoices.filter((inv) =>
      [
        inv.invoiceNumber,
        inv.customerName,
        inv.customerEmail,
        inv.roNumber,
        inv.plateNumber,
        inv.status,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(term)),
    )
  }, [invoices, q])

  const detail = detailQuery.data
  const billableRos = repairOrders.filter(
    (ro) =>
      (ro.status === 'ready_for_delivery' || ro.status === 'delivered') &&
      !invoices.some(
        (inv) => inv.repairOrderId === ro.id && inv.status !== 'void',
      ),
  )

  return (
    <div className="min-w-0 overflow-x-hidden">
      <PageHeader
        title="Invoicing"
        subtitle="Generate service invoices, email customers, and track payments."
      />

      {msg && (
        <p className="mb-3 flex items-center gap-2 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> {msg}
        </p>
      )}
      {error && (
        <p className="mb-3 flex items-center gap-2 text-sm text-danger-500">
          <AlertCircle className="h-4 w-4" /> {error}
        </p>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Card title="Revenue">
          <p className="text-2xl font-semibold">{formatCurrency(summary?.revenue ?? 0)}</p>
        </Card>
        <Card title="Collected">
          <p className="text-2xl font-semibold">{formatCurrency(summary?.collected ?? 0)}</p>
        </Card>
        <Card title="Outstanding">
          <p className="text-2xl font-semibold">
            {formatCurrency(summary?.outstanding ?? 0)}
          </p>
        </Card>
        <Card title="Invoices">
          <p className="text-2xl font-semibold">{summary?.invoiceCount ?? 0}</p>
        </Card>
        <Card title="Emailed">
          <p className="text-2xl font-semibold">{summary?.emailedCount ?? 0}</p>
        </Card>
      </div>

      {billableRos.length > 0 && (
        <Card title="Ready to invoice" className="mb-6">
          <p className="mb-3 text-sm text-steel-600">
            Jobs marked ready/delivered without an invoice. Creating one emails the
            customer automatically when SMTP is configured.
          </p>
          <div className="flex flex-wrap gap-2">
            {billableRos.slice(0, 8).map((ro) => (
              <Button
                key={ro.id}
                size="sm"
                variant="secondary"
                disabled={createFromRo.isPending}
                onClick={() => createFromRo.mutate(ro.id)}
              >
                Invoice {ro.roNumber}
              </Button>
            ))}
          </div>
        </Card>
      )}

      <div className="mb-6 grid min-w-0 gap-6 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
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
                ...repairOrders.map((r) => ({
                  value: r.id,
                  label: `${r.roNumber} · ${r.status.replace(/_/g, ' ')}`,
                })),
              ]}
              {...invoiceForm.register('repairOrderId', {
                onChange: (e) => fillFromRo(e.target.value),
              })}
            />
            <Select
              label="Invoice type"
              options={INVOICE_TYPE_OPTIONS}
              {...invoiceForm.register('invoiceType')}
            />
            <Select
              label="Customer"
              options={[
                { value: '', label: 'Select customer' },
                ...customers.map((c) => ({
                  value: c.id,
                  label: `${c.customerNumber} — ${c.firstName}`,
                })),
              ]}
              {...invoiceForm.register('customerId', { required: true })}
            />
            <Input label="Due date" type="date" {...invoiceForm.register('dueDate')} />
            <div className="grid grid-cols-2 gap-2">
              <Input label="Labor" type="number" {...invoiceForm.register('laborTotal')} />
              <Input label="Parts" type="number" {...invoiceForm.register('partsTotal')} />
              <Input label="Tax" type="number" {...invoiceForm.register('taxAmount')} />
              <Input label="Discount" type="number" {...invoiceForm.register('discountAmount')} />
            </div>
            <Textarea label="Notes" {...invoiceForm.register('notes')} />
            <Button type="submit" disabled={createInv.isPending} className="w-full">
              Create draft invoice
            </Button>
          </form>
        </Card>

        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <Input
              label="Search invoices"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Number, customer, RO, plate…"
            />
          </div>

          <div className="min-w-0 overflow-x-auto rounded-lg border border-steel-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-steel-50 text-xs tracking-wide text-steel-500 uppercase">
                <tr>
                  <th className="px-4 py-3 font-medium">Invoice</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100">
                {isLoading && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-steel-500">
                      Loading…
                    </td>
                  </tr>
                )}
                {!isLoading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-steel-500">
                      No invoices found
                    </td>
                  </tr>
                )}
                {filtered.map((inv) => (
                  <tr key={inv.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-mono font-medium">{inv.invoiceNumber}</p>
                      <p className="text-xs text-steel-500">{formatDate(inv.createdAt)}</p>
                      {inv.roNumber && (
                        <p className="text-xs text-steel-500">RO {inv.roNumber}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-steel-900">
                        {inv.customerName || '—'}
                      </p>
                      <p className="text-xs text-steel-500">
                        {inv.customerEmail || 'No email'}
                      </p>
                      {inv.vehicleLabel && (
                        <p className="text-xs text-steel-500">
                          {inv.vehicleLabel}
                          {inv.plateNumber ? ` · ${inv.plateNumber}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p>{formatCurrency(inv.totalAmount)}</p>
                      <p className="text-xs text-steel-500">
                        Paid {formatCurrency(inv.paidAmount)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(inv.status)}>{inv.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={emailTone(inv.emailStatus)}>
                        {inv.emailStatus || 'not sent'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setViewId(inv.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={sendEmail.isPending || !inv.customerEmail}
                          onClick={() => sendEmail.mutate(inv.id)}
                          title={
                            inv.customerEmail
                              ? 'Email invoice to customer'
                              : 'Customer has no email'
                          }
                        >
                          <Mail className="h-3.5 w-3.5" />
                          Email
                        </Button>
                        {inv.status !== 'paid' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setPayInvoiceId(inv.id)
                              payForm.setValue(
                                'amount',
                                Number(
                                  (
                                    inv.totalAmount - inv.paidAmount
                                  ).toFixed(2),
                                ),
                              )
                            }}
                          >
                            Pay
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {payInvoiceId && (
            <Card title="Record payment" className="mt-4">
              <form
                className="grid gap-3 sm:grid-cols-4"
                onSubmit={payForm.handleSubmit((vals) =>
                  pay.mutate({
                    id: payInvoiceId,
                    amount: Number(vals.amount),
                    method: vals.method,
                    reference: vals.reference,
                  }),
                )}
              >
                <Input
                  label="Amount"
                  type="number"
                  step="0.01"
                  {...payForm.register('amount')}
                />
                <Select
                  label="Method"
                  options={PAYMENT_METHOD_OPTIONS}
                  {...payForm.register('method')}
                />
                <Input label="Reference" {...payForm.register('reference')} />
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={pay.isPending}>
                    Post
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setPayInvoiceId(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {receiptInvoiceId && (
            <div className="mt-4">
              <MediaAttachments
                entityType="invoice"
                entityId={receiptInvoiceId}
                label="Invoice / payment receipts (optional)"
                compact
              />
            </div>
          )}
        </div>
      </div>

      {viewId && (
        <InvoiceDetailModal
          invoice={detail}
          loading={detailQuery.isLoading}
          onClose={() => setViewId(null)}
          onEmail={() => sendEmail.mutate(viewId)}
          emailPending={sendEmail.isPending}
          onPay={() => {
            if (!detail) return
            setPayInvoiceId(detail.id)
            payForm.setValue(
              'amount',
              Number((detail.totalAmount - detail.paidAmount).toFixed(2)),
            )
          }}
          onReceipts={() => setReceiptInvoiceId(viewId)}
        />
      )}
    </div>
  )
}

function InvoiceDetailModal({
  invoice,
  loading,
  onClose,
  onEmail,
  emailPending,
  onPay,
  onReceipts,
}: {
  invoice?: Invoice
  loading: boolean
  onClose: () => void
  onEmail: () => void
  emailPending: boolean
  onPay: () => void
  onReceipts: () => void
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-steel-950/45"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[min(720px,calc(100dvh-2rem))] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-steel-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-steel-100 bg-steel-950 px-5 py-4 text-white">
          <div>
            <p className="font-mono text-xs tracking-[0.16em] text-steel-300 uppercase">
              Invoice
            </p>
            <h2 className="mt-1 text-xl font-semibold">
              {invoice?.invoiceNumber || '…'}
            </h2>
            <p className="mt-1 text-sm text-steel-300">
              {invoice?.customerName || 'Customer'}
              {invoice?.roNumber ? ` · ${invoice.roNumber}` : ''}
            </p>
          </div>
          <button
            type="button"
            className="rounded-md p-1 text-steel-300 hover:bg-white/10 hover:text-white"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {loading && <p className="text-sm text-steel-500">Loading invoice…</p>}
          {invoice && (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                <Badge tone={statusTone(invoice.status)}>{invoice.status}</Badge>
                <Badge tone={emailTone(invoice.emailStatus)}>
                  email: {invoice.emailStatus || 'not sent'}
                </Badge>
                {invoice.dueDate && (
                  <Badge tone="slate">Due {formatDate(invoice.dueDate)}</Badge>
                )}
              </div>

              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-steel-50 p-3">
                  <p className="text-xs text-steel-500 uppercase tracking-wide">Bill to</p>
                  <p className="mt-1 font-medium">{invoice.customerName}</p>
                  <p className="text-sm text-steel-600">{invoice.customerEmail || '—'}</p>
                  <p className="text-sm text-steel-600">{invoice.customerMobile || ''}</p>
                </div>
                <div className="rounded-lg bg-steel-50 p-3">
                  <p className="text-xs text-steel-500 uppercase tracking-wide">Vehicle</p>
                  <p className="mt-1 font-medium">{invoice.vehicleLabel || '—'}</p>
                  <p className="text-sm text-steel-600">
                    {invoice.plateNumber || 'No plate'}
                  </p>
                  {invoice.repairOrderId && (
                    <Link
                      to={`/repair-orders/${invoice.repairOrderId}`}
                      className="mt-1 inline-block text-sm font-medium text-steel-800 underline"
                    >
                      Open repair order
                    </Link>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-steel-200">
                <table className="min-w-full text-sm">
                  <thead className="bg-steel-50 text-xs uppercase text-steel-500">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Description</th>
                      <th className="px-3 py-2 text-right font-medium">Qty</th>
                      <th className="px-3 py-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-steel-100">
                    {(invoice.lines ?? []).map((line, i) => (
                      <tr key={`${line.description}-${i}`}>
                        <td className="px-3 py-2">
                          <p className={cn(line.kind === 'labor' ? 'font-medium' : '')}>
                            {line.description}
                          </p>
                          <p className="text-[11px] uppercase tracking-wide text-steel-400">
                            {line.kind}
                          </p>
                        </td>
                        <td className="px-3 py-2 text-right text-steel-600">{line.qty}</td>
                        <td className="px-3 py-2 text-right font-medium">
                          {formatCurrency(line.amount)}
                        </td>
                      </tr>
                    ))}
                    {(invoice.lines ?? []).length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-3 py-4 text-steel-500">
                          No line items linked (manual invoice)
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 ml-auto w-full max-w-xs space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-steel-500">Labor</span>
                  <span>{formatCurrency(invoice.laborTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-steel-500">Parts</span>
                  <span>{formatCurrency(invoice.partsTotal)}</span>
                </div>
                {invoice.discountAmount > 0 && (
                  <div className="flex justify-between text-amber-700">
                    <span>Discount</span>
                    <span>-{formatCurrency(invoice.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-steel-500">Tax ({invoice.taxRate ?? 15}%)</span>
                  <span>{formatCurrency(invoice.taxAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-steel-200 pt-2 text-base font-semibold">
                  <span>Total</span>
                  <span>{formatCurrency(invoice.totalAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-steel-500">Paid</span>
                  <span>{formatCurrency(invoice.paidAmount)}</span>
                </div>
                <div className="flex justify-between font-semibold text-amber-800">
                  <span>Balance due</span>
                  <span>
                    {formatCurrency(
                      invoice.balanceDue ??
                        Math.max(0, invoice.totalAmount - invoice.paidAmount),
                    )}
                  </span>
                </div>
              </div>

              {invoice.emailError && (
                <p className="mt-3 text-sm text-danger-500">{invoice.emailError}</p>
              )}
              {invoice.notes && (
                <p className="mt-3 rounded-lg bg-steel-50 px-3 py-2 text-sm text-steel-600">
                  {invoice.notes}
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-steel-100 px-5 py-3">
          <Button
            size="sm"
            onClick={onEmail}
            disabled={emailPending || !invoice?.customerEmail}
          >
            <Mail className="h-3.5 w-3.5" />
            {emailPending ? 'Sending…' : 'Email customer'}
          </Button>
          {invoice && invoice.status !== 'paid' && (
            <Button size="sm" variant="secondary" onClick={onPay}>
              Record payment
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={onReceipts}>
            Receipts
          </Button>
          <Button size="sm" variant="ghost" className="ms-auto" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  )
}
