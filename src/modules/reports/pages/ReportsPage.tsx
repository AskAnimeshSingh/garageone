import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  downloadReport,
  getReportCatalog,
  runReport,
  type ReportFilterKey,
  type ReportFilters,
} from '@/shared/api/adminApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { SERVICE_TYPE_OPTIONS, STOCK_LOCATION_OPTIONS } from '@/shared/data/formOptions'
import { formatCurrency } from '@/shared/utils/format'
import { useWorkshopScope } from '@/shared/hooks/useWorkshopScope'

const MODULE_LABELS: Record<string, string> = {
  operations: 'Operations',
  parts: 'Parts & Inventory',
  accounting: 'Accounting',
  hr: 'Human Resources',
  crm: 'CRM & Marketing',
}

const FILTER_LABELS: Record<ReportFilterKey, string> = {
  dateFrom: 'From date',
  dateTo: 'To date',
  status: 'Status',
  advisorName: 'Advisor',
  serviceType: 'Service type',
  paymentType: 'Payment type',
  location: 'Stock location',
  department: 'Department',
  channel: 'Channel',
  invoiceStatus: 'Invoice status',
  customerStatus: 'Customer status',
  stage: 'Lead stage',
}

const STATUS_OPTIONS: Partial<Record<ReportFilterKey, Array<{ value: string; label: string }>>> = {
  status: [
    { value: '', label: 'All' },
    { value: 'not_started', label: 'Not started' },
    { value: 'ongoing', label: 'Ongoing' },
    { value: 'waiting_for_parts', label: 'Waiting for parts' },
    { value: 'waiting_for_approval', label: 'Waiting for approval' },
    { value: 'ready_for_delivery', label: 'Ready for delivery' },
    { value: 'delivered', label: 'Delivered' },
    { value: 'working', label: 'Working (tech)' },
    { value: 'idle', label: 'Idle (tech)' },
    { value: 'off', label: 'Off (tech)' },
    { value: 'active', label: 'Active (HR)' },
    { value: 'inactive', label: 'Inactive (HR)' },
    { value: 'pending', label: 'Pending leave' },
    { value: 'approved', label: 'Approved leave' },
    { value: 'rejected', label: 'Rejected leave' },
  ],
  invoiceStatus: [
    { value: '', label: 'All' },
    { value: 'draft', label: 'Draft' },
    { value: 'posted', label: 'Posted' },
    { value: 'partial', label: 'Partial' },
    { value: 'paid', label: 'Paid' },
    { value: 'void', label: 'Void' },
  ],
  customerStatus: [
    { value: '', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'blacklisted', label: 'Blacklisted' },
  ],
  paymentType: [
    { value: '', label: 'All' },
    { value: 'cash', label: 'Cash' },
    { value: 'credit', label: 'Credit' },
    { value: 'internal', label: 'Internal' },
    { value: 'service_contract', label: 'Service contract' },
    { value: 'workshop', label: 'Workshop' },
    { value: 'back_job', label: 'Back job' },
  ],
  channel: [
    { value: '', label: 'All' },
    { value: 'whatsapp', label: 'WhatsApp' },
    { value: 'sms', label: 'SMS' },
    { value: 'email', label: 'Email' },
  ],
  location: [{ value: '', label: 'All' }, ...STOCK_LOCATION_OPTIONS],
  serviceType: [{ value: '', label: 'All' }, ...SERVICE_TYPE_OPTIONS],
  stage: [
    { value: '', label: 'All' },
    { value: 'new', label: 'New' },
    { value: 'contacted', label: 'Contacted' },
    { value: 'qualified', label: 'Qualified' },
    { value: 'proposal', label: 'Proposal' },
    { value: 'won', label: 'Won' },
    { value: 'lost', label: 'Lost' },
  ],
}

function defaultDateFrom() {
  const d = new Date()
  d.setDate(d.getDate() - 30)
  return d.toISOString().slice(0, 10)
}

function defaultDateTo() {
  return new Date().toISOString().slice(0, 10)
}

function formatCell(value: string | number | boolean | null | undefined) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number') {
    if (Number.isInteger(value)) return String(value)
    return value.toLocaleString(undefined, { maximumFractionDigits: 2 })
  }
  return String(value)
}

export function ReportsPage({ moduleId }: { moduleId?: string }) {
  const { t } = useTranslation()
  const [selectedType, setSelectedType] = useState('wip_aging')
  const [draftFilters, setDraftFilters] = useState<ReportFilters>({
    dateFrom: defaultDateFrom(),
    dateTo: defaultDateTo(),
  })
  const [appliedFilters, setAppliedFilters] = useState<ReportFilters>({
    dateFrom: defaultDateFrom(),
    dateTo: defaultDateTo(),
  })
  const [exportError, setExportError] = useState<string | null>(null)

  const catalogQuery = useQuery({
    queryKey: ['reports', 'catalog'],
    queryFn: getReportCatalog,
  })

  const catalog = useMemo(() => {
    const all = catalogQuery.data ?? []
    if (!moduleId) return all
    return all.filter((r) => r.module === moduleId)
  }, [catalogQuery.data, moduleId])

  const selected = useMemo(
    () => catalog.find((r) => r.type === selectedType) ?? catalog[0],
    [catalog, selectedType],
  )

  const activeType = selected?.type ?? selectedType

  const workshopScope = useWorkshopScope()
  const reportQuery = useQuery({
    queryKey: ['reports', 'run', activeType, appliedFilters, workshopScope],
    queryFn: () => runReport(activeType, appliedFilters),
    enabled: Boolean(activeType),
  })

  const exportMutation = useMutation({
    mutationFn: (format: 'pdf' | 'xlsx') =>
      downloadReport(activeType, format, appliedFilters),
    onMutate: () => setExportError(null),
    onError: (err) => setExportError(getApiErrorMessage(err, 'Export failed')),
  })

  const grouped = useMemo(() => {
    const map = new Map<string, typeof catalog>()
    for (const item of catalog) {
      const list = map.get(item.module) ?? []
      list.push(item)
      map.set(item.module, list)
    }
    return [...map.entries()]
  }, [catalog])

  function updateFilter(key: ReportFilterKey, value: string) {
    setDraftFilters((prev) => ({ ...prev, [key]: value }))
  }

  function applyFilters() {
    setAppliedFilters({ ...draftFilters })
  }

  function resetFilters() {
    const next = {
      dateFrom: defaultDateFrom(),
      dateTo: defaultDateTo(),
    }
    setDraftFilters(next)
    setAppliedFilters(next)
  }

  if (catalogQuery.isLoading) {
    return <p className="text-sm text-steel-500">{t('common.loading')}</p>
  }

  if (catalogQuery.error) {
    return (
      <p className="text-sm text-danger-500">
        {getApiErrorMessage(catalogQuery.error, 'Failed to load report catalog')}
      </p>
    )
  }

  const report = reportQuery.data

  return (
    <div>
      <PageHeader
        title={
          moduleId && MODULE_LABELS[moduleId]
            ? `${MODULE_LABELS[moduleId]} reports`
            : t('nav.reports')
        }
        subtitle={
          moduleId
            ? `Reports for ${MODULE_LABELS[moduleId] ?? moduleId}. Export respects your permissions.`
            : 'Filter any module report and export to PDF or Excel.'
        }
        actions={
          <>
            <Button
              variant="secondary"
              disabled={exportMutation.isPending || !report}
              onClick={() => exportMutation.mutate('xlsx')}
            >
              {exportMutation.isPending ? 'Exporting…' : 'Export Excel'}
            </Button>
            <Button
              variant="accent"
              disabled={exportMutation.isPending || !report}
              onClick={() => exportMutation.mutate('pdf')}
            >
              {exportMutation.isPending ? 'Exporting…' : 'Export PDF'}
            </Button>
          </>
        }
      />

      {exportError && (
        <p className="mb-4 text-sm text-danger-500">{exportError}</p>
      )}

      <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
        <Card title="Report catalog">
          <div className="space-y-4">
            {grouped.map(([module, items]) => (
              <div key={module}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-steel-500">
                  {MODULE_LABELS[module] ?? module}
                </p>
                <div className="space-y-1">
                  {(items ?? []).map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => setSelectedType(item.type)}
                      className={`w-full rounded-md px-3 py-2 text-left text-sm transition ${
                        selectedType === item.type
                          ? 'bg-steel-800 text-white'
                          : 'hover:bg-steel-50 text-steel-800'
                      }`}
                    >
                      <span className="block font-medium">{item.title}</span>
                      <span
                        className={`mt-0.5 block text-xs ${
                          selectedType === item.type
                            ? 'text-steel-200'
                            : 'text-steel-500'
                        }`}
                      >
                        {item.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card title={selected?.title ?? 'Report'}>
            {selected?.description && (
              <p className="mb-4 text-sm text-steel-500">{selected.description}</p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(selected?.filters ?? []).map((key) => {
                const options = STATUS_OPTIONS[key]
                if (options) {
                  return (
                    <Select
                      key={key}
                      label={FILTER_LABELS[key]}
                      options={options}
                      value={draftFilters[key] ?? ''}
                      onChange={(e) => updateFilter(key, e.target.value)}
                    />
                  )
                }
                if (key === 'dateFrom' || key === 'dateTo') {
                  return (
                    <Input
                      key={key}
                      type="date"
                      label={FILTER_LABELS[key]}
                      value={draftFilters[key] ?? ''}
                      onChange={(e) => updateFilter(key, e.target.value)}
                    />
                  )
                }
                return (
                  <Input
                    key={key}
                    label={FILTER_LABELS[key]}
                    value={draftFilters[key] ?? ''}
                    onChange={(e) => updateFilter(key, e.target.value)}
                    placeholder={FILTER_LABELS[key]}
                  />
                )
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={applyFilters}>Apply filters</Button>
              <Button variant="secondary" onClick={resetFilters}>
                Reset
              </Button>
            </div>
          </Card>

          {reportQuery.isLoading && (
            <p className="text-sm text-steel-500">{t('common.loading')}</p>
          )}

          {reportQuery.error && (
            <p className="text-sm text-danger-500">
              {getApiErrorMessage(reportQuery.error, 'Failed to run report')}
            </p>
          )}

          {report && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {report.summary.map((item) => (
                  <Card key={item.label} title={item.label}>
                    <p className="text-2xl font-semibold text-steel-900">
                      {typeof item.value === 'number' &&
                      /amount|sales|spend|profit|cost|revenue|value|outstanding|tax|payroll/i.test(
                        item.label,
                      )
                        ? formatCurrency(Number(item.value))
                        : formatCell(item.value)}
                    </p>
                  </Card>
                ))}
              </div>

              <Card title="Preview">
                <p className="mb-3 text-xs text-steel-500">
                  {report.rows.length} row(s) · generated{' '}
                  {report.generatedAt.slice(0, 19).replace('T', ' ')}
                </p>
                {report.rows.length === 0 ? (
                  <p className="text-sm text-steel-500">
                    No rows matched the selected filters.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase text-steel-500">
                          {report.columns.map((col) => (
                            <th
                              key={col.key}
                              className={`pb-2 pr-3 ${col.align === 'right' ? 'text-right' : ''}`}
                            >
                              {col.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-steel-100">
                        {report.rows.slice(0, 100).map((row, idx) => (
                          <tr key={idx}>
                            {report.columns.map((col) => (
                              <td
                                key={col.key}
                                className={`py-2 pr-3 ${col.align === 'right' ? 'text-right font-medium' : ''}`}
                              >
                                {formatCell(row[col.key])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {report.rows.length > 100 && (
                      <p className="mt-3 text-xs text-steel-500">
                        Showing first 100 of {report.rows.length} rows. Export PDF/Excel for the full set.
                      </p>
                    )}
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
