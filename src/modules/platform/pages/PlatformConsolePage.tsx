import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/shared/stores/authStore'
import {
  bootstrapPlatform,
  completePrivacyRequest,
  createAlertRule,
  createApiKey,
  createBranch,
  updateBranch,
  createChartAccount,
  createCommission,
  createCreditNote,
  createCycleCount,
  createExchangeRate,
  createInspectionTemplate,
  createLaborItem,
  createNps,
  createPrivacyRequest,
  createRelease,
  createReminder,
  createStockMovement,
  createTenant,
  createWebhook,
  decideApproval,
  getHealth,
  getLoyalty,
  getPlatformOverview,
  getTenantSettings,
  listAlertRules,
  listApiKeys,
  listApprovals,
  listBranches,
  listChartAccounts,
  listCommissions,
  listConsents,
  listCreditNotes,
  listCycleCounts,
  listDevices,
  listExchangeRates,
  listFeatureFlags,
  listInspectionTemplates,
  listIntegrations,
  listLaborCatalog,
  listNotificationLogs,
  listNotificationTemplates,
  listNps,
  listPlans,
  listPrivacyRequests,
  listReleases,
  listReminders,
  listSessions,
  listStockMovements,
  listSyncConflicts,
  listTenants,
  listTranslations,
  listWebhooks,
  registerDevice,
  resolveSyncConflict,
  revokeApiKey,
  revokeDevice,
  revokeSession,
  updateLoyalty,
  updateTenantSettings,
  upsertConsent,
  upsertFeatureFlag,
  upsertIntegration,
  upsertNotificationTemplate,
  upsertTranslation,
  broadcastNotification,
} from '@/shared/api/platformApi'
import { listParts } from '@/shared/api/adminApi'
import { listCustomers } from '@/shared/api/workshopApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Badge } from '@/shared/components/ui/Badge'
import { Textarea } from '@/shared/components/ui/Textarea'

const TABS = [
  { id: 'saas', label: 'SaaS / Tenants' },
  { id: 'security', label: 'Security & Privacy' },
  { id: 'catalog', label: 'Catalogs' },
  { id: 'inventory', label: 'Inventory Ops' },
  { id: 'finance', label: 'Finance Config' },
  { id: 'crm', label: 'CRM Admin' },
  { id: 'integrations', label: 'Integrations' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'locale', label: 'Localization' },
  { id: 'sync', label: 'Mobile Sync' },
  { id: 'ops', label: 'Platform Ops' },
] as const

type TabId = (typeof TABS)[number]['id']

/** System Super Admin only creates branches — hide SaaS/config create surfaces. */
const OWNER_TABS: Array<{ id: TabId; label: string }> = [
  { id: 'saas', label: 'Workshops' },
]

function SimpleTable({
  columns,
  rows,
}: {
  columns: string[]
  rows: Array<Array<string | number | boolean | null | undefined>>
}) {
  if (!rows.length) return <p className="text-sm text-steel-500">No records yet.</p>
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase text-steel-500">
            {columns.map((c) => (
              <th key={c} className="pb-2 pr-3">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-steel-100">
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} className="py-2 pr-3">
                  {cell === null || cell === undefined || cell === ''
                    ? '—'
                    : String(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function PlatformConsolePage() {
  const qc = useQueryClient()
  const isSuperAdmin = useAuthStore((s) => s.user?.role) === 'super_admin'
  const visibleTabs = isSuperAdmin ? OWNER_TABS : [...TABS]
  const [tab, setTab] = useState<TabId>('saas')
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null)

  const overview = useQuery({ queryKey: ['platform', 'overview'], queryFn: getPlatformOverview })
  const tenants = useQuery({ queryKey: ['platform', 'tenants'], queryFn: listTenants })
  const branches = useQuery({ queryKey: ['platform', 'branches'], queryFn: listBranches })
  const plans = useQuery({ queryKey: ['platform', 'plans'], queryFn: listPlans })
  const settings = useQuery({ queryKey: ['platform', 'settings'], queryFn: getTenantSettings })
  const flags = useQuery({ queryKey: ['platform', 'flags'], queryFn: listFeatureFlags })
  const labor = useQuery({ queryKey: ['catalog', 'labor'], queryFn: listLaborCatalog })
  const templates = useQuery({
    queryKey: ['catalog', 'templates'],
    queryFn: listInspectionTemplates,
  })
  const movements = useQuery({ queryKey: ['inventory', 'movements'], queryFn: listStockMovements })
  const counts = useQuery({ queryKey: ['inventory', 'counts'], queryFn: listCycleCounts })
  const approvals = useQuery({ queryKey: ['approvals'], queryFn: () => listApprovals() })
  const accounts = useQuery({ queryKey: ['coa'], queryFn: listChartAccounts })
  const credits = useQuery({ queryKey: ['credit-notes'], queryFn: listCreditNotes })
  const rates = useQuery({ queryKey: ['fx'], queryFn: listExchangeRates })
  const commissions = useQuery({ queryKey: ['commissions'], queryFn: listCommissions })
  const consents = useQuery({ queryKey: ['consents'], queryFn: () => listConsents() })
  const nps = useQuery({ queryKey: ['nps'], queryFn: listNps })
  const reminders = useQuery({ queryKey: ['reminders'], queryFn: listReminders })
  const loyalty = useQuery({ queryKey: ['loyalty'], queryFn: getLoyalty })
  const integrations = useQuery({ queryKey: ['integrations'], queryFn: listIntegrations })
  const webhooks = useQuery({ queryKey: ['webhooks'], queryFn: listWebhooks })
  const notifTemplates = useQuery({
    queryKey: ['notif-templates'],
    queryFn: listNotificationTemplates,
  })
  const alertRules = useQuery({ queryKey: ['alert-rules'], queryFn: listAlertRules })
  const notifLogs = useQuery({ queryKey: ['notif-logs'], queryFn: listNotificationLogs })
  const translations = useQuery({ queryKey: ['translations'], queryFn: () => listTranslations() })
  const privacy = useQuery({ queryKey: ['privacy'], queryFn: listPrivacyRequests })
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: listSessions })
  const apiKeys = useQuery({ queryKey: ['api-keys'], queryFn: listApiKeys })
  const devices = useQuery({ queryKey: ['devices'], queryFn: listDevices })
  const conflicts = useQuery({ queryKey: ['conflicts'], queryFn: listSyncConflicts })
  const releases = useQuery({ queryKey: ['releases'], queryFn: listReleases })
  const health = useQuery({ queryKey: ['health'], queryFn: getHealth })
  const parts = useQuery({ queryKey: ['parts'], queryFn: listParts })
  const customers = useQuery({
    queryKey: ['customers'],
    queryFn: () => listCustomers(),
  })

  const invalidate = (...keys: string[]) => {
    void qc.invalidateQueries({ queryKey: keys })
  }

  const run = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => {
      setErr(null)
      setMsg('Saved')
    },
    onError: (e) => {
      setMsg(null)
      setErr(getApiErrorMessage(e))
    },
  })

  const partOptions = useMemo(() => {
    const rows = (parts.data ?? []) as Array<{
      id: string
      partNumber: string
      name: string
    }>
    return rows.map((p) => ({
      value: p.id,
      label: `${p.partNumber} — ${p.name}`,
    }))
  }, [parts.data])

  const customerOptions = useMemo(() => {
    const rows = (customers.data ?? []) as Array<{
      id: string
      firstName: string
      secondName: string
      customerNumber: string
    }>
    return rows.map((c) => ({
      value: c.id,
      label: `${c.customerNumber} — ${c.firstName} ${c.secondName}`,
    }))
  }, [customers.data])

  const o = overview.data as
    | {
        planCode: string
        demoMode: boolean
        usage: {
          users: number
          maxUsers: number
          vehicles: number
          maxVehicles: number
          locations: number
          maxLocations: number
        }
        openApprovals: number
        pendingPrivacy: number
        openSyncConflicts: number
        integrationsEnabled: number
      }
    | undefined

  return (
    <div>
      <PageHeader
        title={isSuperAdmin ? 'Workshops' : 'Admin console'}
        subtitle={
          isSuperAdmin
            ? 'Create and manage workshop locations. Assign Workshop Admins from Staff users. All other data is view-only.'
            : 'Full platform administration: SaaS, security, catalogs, finance, CRM, integrations, sync, and ops.'
        }
        actions={
          isSuperAdmin ? undefined : (
            <Button
              variant="secondary"
              onClick={() =>
                run.mutate(async () => {
                  await bootstrapPlatform()
                  invalidate('platform')
                  setMsg('Defaults bootstrapped')
                })
              }
            >
              Bootstrap defaults
            </Button>
          )
        }
      />

      {msg && <p className="mb-3 text-sm text-green-700">{msg}</p>}
      {err && <p className="mb-3 text-sm text-danger-500">{err}</p>}

      {o && !isSuperAdmin && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Card title="Plan / usage">
            <p className="text-lg font-semibold">{o.planCode}</p>
            <p className="text-xs text-steel-500">
              Users {o.usage.users}/{o.usage.maxUsers} · Vehicles {o.usage.vehicles}/
              {o.usage.maxVehicles} · Locations {o.usage.locations}/{o.usage.maxLocations}
            </p>
            {o.demoMode && <Badge tone="amber">Demo mode</Badge>}
          </Card>
          <Card title="Open approvals">
            <p className="text-3xl font-semibold">{o.openApprovals}</p>
          </Card>
          <Card title="Privacy queue">
            <p className="text-3xl font-semibold">{o.pendingPrivacy}</p>
          </Card>
          <Card title="Sync conflicts">
            <p className="text-3xl font-semibold">{o.openSyncConflicts}</p>
          </Card>
        </div>
      )}

      {!isSuperAdmin && (
        <div className="mb-4 flex flex-wrap gap-1">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3 py-1.5 text-sm ${
                tab === t.id ? 'bg-steel-800 text-white' : 'bg-white text-steel-700 border border-steel-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {tab === 'saas' && (
        <div className={`grid gap-4 ${isSuperAdmin ? '' : 'xl:grid-cols-2'}`}>
          {!isSuperAdmin && (
          <Card title="Tenants">
            <SimpleTable
              columns={['Name', 'Status', 'Plan', 'Workshops', 'Users']}
              rows={(tenants.data as Array<Record<string, unknown>> | undefined)?.map((t) => [
                String(t.name),
                String(t.status),
                String(t.planCode),
                String((t._count as { branches?: number })?.branches ?? ''),
                String((t._count as { users?: number })?.users ?? ''),
              ]) ?? []}
            />
            <form
              className="mt-4 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createTenant({
                    name: String(fd.get('name')),
                    planCode: String(fd.get('planCode') || 'starter'),
                    adminEmail: String(fd.get('adminEmail')),
                    adminName: String(fd.get('adminName')),
                    adminPassword: String(fd.get('adminPassword')),
                  })
                  invalidate('platform', 'tenants')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="name" label="Tenant name" required />
              <Select
                name="planCode"
                label="Plan"
                options={(plans.data as Array<{ code: string; name: string }> | undefined)?.map(
                  (p) => ({ value: p.code, label: p.name }),
                ) ?? [{ value: 'starter', label: 'Starter' }]}
              />
              <Input name="adminName" label="First admin name" required />
              <Input name="adminEmail" label="Admin email" type="email" required />
              <Input name="adminPassword" label="Temp password" required />
              <div className="flex items-end">
                <Button type="submit">Onboard tenant</Button>
              </div>
            </form>
          </Card>
          )}

          <Card title="Workshops">
            <div className="space-y-3">
              {(
                (branches.data as Array<{
                  id: string
                  name: string
                  code: string
                  address?: string
                  city: string
                  phone?: string
                  bayCount: number
                  isActive: boolean
                }> | undefined) ?? []
              ).map((b) =>
                editingBranchId === b.id ? (
                  <form
                    key={b.id}
                    className="grid gap-2 rounded-md border border-amber-200 bg-amber-50/50 p-3 sm:grid-cols-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const fd = new FormData(e.currentTarget)
                      run.mutate(async () => {
                        await updateBranch(b.id, {
                          name: String(fd.get('name')),
                          code: String(fd.get('code') || ''),
                          address: String(fd.get('address') || ''),
                          city: String(fd.get('city') || ''),
                          phone: String(fd.get('phone') || ''),
                          bayCount: Number(fd.get('bayCount') || 4),
                          isActive: fd.get('isActive') === 'true',
                        })
                        invalidate('platform', 'branches')
                        setEditingBranchId(null)
                        setMsg('Workshop updated')
                      })
                    }}
                  >
                    <p className="sm:col-span-2 text-sm font-medium text-steel-800">
                      Edit workshop
                    </p>
                    <Input name="name" label="Workshop name" defaultValue={b.name} required />
                    <Input name="code" label="Code" defaultValue={b.code || ''} />
                    <Input name="city" label="City" defaultValue={b.city || ''} />
                    <Input name="phone" label="Phone" defaultValue={b.phone || ''} />
                    <Input
                      name="address"
                      label="Address"
                      defaultValue={b.address || ''}
                      className="sm:col-span-2"
                    />
                    <Input
                      name="bayCount"
                      label="Bay count"
                      type="number"
                      defaultValue={b.bayCount}
                    />
                    <Select
                      name="isActive"
                      label="Status"
                      defaultValue={b.isActive ? 'true' : 'false'}
                      options={[
                        { value: 'true', label: 'Active' },
                        { value: 'false', label: 'Inactive' },
                      ]}
                    />
                    <div className="flex gap-2 sm:col-span-2">
                      <Button type="submit" disabled={run.isPending}>
                        {run.isPending ? 'Saving…' : 'Save changes'}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setEditingBranchId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-steel-200 bg-white px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-steel-900">
                        {b.name}
                        {!b.isActive && (
                          <Badge tone="slate" className="ml-2">
                            Inactive
                          </Badge>
                        )}
                      </p>
                      <p className="text-xs text-steel-500">
                        {[b.code, b.city, b.phone, `${b.bayCount} bays`]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {b.address ? (
                        <p className="text-xs text-steel-400">{b.address}</p>
                      ) : null}
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      type="button"
                      onClick={() => setEditingBranchId(b.id)}
                    >
                      Edit
                    </Button>
                  </div>
                ),
              )}
              {!(Array.isArray(branches.data) && branches.data.length > 0) && (
                <p className="text-sm text-steel-500">No workshops yet.</p>
              )}
            </div>

            <form
              className="mt-4 grid gap-2 border-t border-steel-100 pt-4 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createBranch({
                    name: String(fd.get('name')),
                    code: String(fd.get('code') || ''),
                    address: String(fd.get('address') || ''),
                    city: String(fd.get('city') || ''),
                    phone: String(fd.get('phone') || ''),
                    bayCount: Number(fd.get('bayCount') || 4),
                  })
                  invalidate('platform', 'branches')
                  e.currentTarget.reset()
                  setMsg('Workshop created')
                })
              }}
            >
              <p className="sm:col-span-2 text-sm font-medium text-steel-800">
                Add workshop
              </p>
              <Input name="name" label="Workshop name" required />
              <Input name="code" label="Code" />
              <Input name="city" label="City" />
              <Input name="phone" label="Phone" />
              <Input name="address" label="Address" className="sm:col-span-2" />
              <Input name="bayCount" label="Bay count" type="number" defaultValue={4} />
              <div className="flex items-end">
                <Button type="submit">Add workshop</Button>
              </div>
            </form>
          </Card>

          {!isSuperAdmin && (
            <>
              <Card title="Plans">
                <SimpleTable
                  columns={['Code', 'Name', 'Price', 'Users', 'Locations']}
                  rows={(plans.data as Array<Record<string, unknown>> | undefined)?.map((p) => [
                    String(p.code),
                    String(p.name),
                    String(p.priceMonthly),
                    String(p.maxUsers),
                    String(p.maxLocations),
                  ]) ?? []}
                />
              </Card>

              <Card title="Feature flags">
                <SimpleTable
                  columns={['Key', 'Enabled', 'Note']}
                  rows={(flags.data as Array<Record<string, unknown>> | undefined)?.map((f) => [
                    String(f.key),
                    String(f.enabled),
                    String(f.note),
                  ]) ?? []}
                />
                <form
                  className="mt-4 grid gap-2 sm:grid-cols-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const fd = new FormData(e.currentTarget)
                    run.mutate(async () => {
                      await upsertFeatureFlag({
                        key: String(fd.get('key')),
                        enabled: fd.get('enabled') === 'true',
                        note: String(fd.get('note') || ''),
                      })
                      invalidate('platform', 'flags')
                    })
                  }}
                >
                  <Input name="key" label="Flag key" required />
                  <Select
                    name="enabled"
                    label="Enabled"
                    options={[
                      { value: 'true', label: 'On' },
                      { value: 'false', label: 'Off' },
                    ]}
                  />
                  <Input name="note" label="Note" />
                  <Button type="submit">Save flag</Button>
                </form>
              </Card>
            </>
          )}
        </div>
      )}

      {tab === 'security' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Security & policy">
            {settings.data ? (
              <form
                className="grid gap-2 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  const fd = new FormData(e.currentTarget)
                  run.mutate(async () => {
                    await updateTenantSettings({
                      require2faAdmins: fd.get('require2faAdmins') === 'on',
                      require2faTechs: fd.get('require2faTechs') === 'on',
                      passwordMinLength: Number(fd.get('passwordMinLength') || 8),
                      lockoutAttempts: Number(fd.get('lockoutAttempts') || 5),
                      lockoutMinutes: Number(fd.get('lockoutMinutes') || 15),
                      poApprovalThreshold: Number(fd.get('poApprovalThreshold') || 5000),
                      taxRateLabor: Number(fd.get('taxRateLabor') || 15),
                      taxRateParts: Number(fd.get('taxRateParts') || 15),
                      taxJurisdiction: String(fd.get('taxJurisdiction') || 'SA-VAT'),
                      periodLockedUntil: String(fd.get('periodLockedUntil') || '') || null,
                      dataRetentionDays: Number(fd.get('dataRetentionDays') || 365),
                    })
                    invalidate('platform', 'settings')
                  })
                }}
              >
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="require2faAdmins"
                    defaultChecked={Boolean((settings.data as { require2faAdmins?: boolean }).require2faAdmins)}
                  />
                  Enforce 2FA for admins
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="require2faTechs"
                    defaultChecked={Boolean((settings.data as { require2faTechs?: boolean }).require2faTechs)}
                  />
                  Enforce 2FA for technicians
                </label>
                <Input
                  name="passwordMinLength"
                  label="Min password length"
                  type="number"
                  defaultValue={(settings.data as { passwordMinLength?: number }).passwordMinLength ?? 8}
                />
                <Input
                  name="lockoutAttempts"
                  label="Lockout attempts"
                  type="number"
                  defaultValue={(settings.data as { lockoutAttempts?: number }).lockoutAttempts ?? 5}
                />
                <Input
                  name="lockoutMinutes"
                  label="Lockout minutes"
                  type="number"
                  defaultValue={(settings.data as { lockoutMinutes?: number }).lockoutMinutes ?? 15}
                />
                <Input
                  name="poApprovalThreshold"
                  label="PO approval threshold"
                  type="number"
                  defaultValue={(settings.data as { poApprovalThreshold?: number }).poApprovalThreshold ?? 5000}
                />
                <Input
                  name="taxRateLabor"
                  label="Labor tax %"
                  type="number"
                  defaultValue={(settings.data as { taxRateLabor?: number }).taxRateLabor ?? 15}
                />
                <Input
                  name="taxRateParts"
                  label="Parts tax %"
                  type="number"
                  defaultValue={(settings.data as { taxRateParts?: number }).taxRateParts ?? 15}
                />
                <Input
                  name="taxJurisdiction"
                  label="Tax jurisdiction"
                  defaultValue={(settings.data as { taxJurisdiction?: string }).taxJurisdiction ?? 'SA-VAT'}
                />
                <Input
                  name="periodLockedUntil"
                  label="Period locked until"
                  type="date"
                  defaultValue={
                    (settings.data as { periodLockedUntil?: string }).periodLockedUntil?.slice(0, 10) ??
                    ''
                  }
                />
                <Input
                  name="dataRetentionDays"
                  label="Data retention days"
                  type="number"
                  defaultValue={(settings.data as { dataRetentionDays?: number }).dataRetentionDays ?? 365}
                />
                <Button type="submit">Save policy</Button>
              </form>
            ) : (
              <p className="text-sm text-steel-500">Loading settings…</p>
            )}
          </Card>

          <Card title="Sessions">
            <SimpleTable
              columns={['User', 'IP', 'Created', '']}
              rows={(sessions.data as Array<Record<string, unknown>> | undefined)?.map((s) => [
                String(s.userId),
                String(s.ip),
                String(s.createdAt).slice(0, 19),
                'revoke',
              ]) ?? []}
            />
            <div className="mt-2 space-y-1">
              {(sessions.data as Array<{ id: string }> | undefined)?.map((s) => (
                <Button
                  key={s.id}
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    run.mutate(async () => {
                      await revokeSession(s.id)
                      invalidate('sessions')
                    })
                  }
                >
                  Revoke {s.id.slice(0, 8)}
                </Button>
              ))}
            </div>
          </Card>

          <Card title="API keys">
            <SimpleTable
              columns={['Name', 'Prefix', 'Scopes', 'Revoked']}
              rows={(apiKeys.data as Array<Record<string, unknown>> | undefined)?.map((k) => [
                String(k.name),
                String(k.keyPrefix),
                Array.isArray(k.scopes) ? (k.scopes as string[]).join(',') : '',
                String(k.revoked),
              ]) ?? []}
            />
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  const created = (await createApiKey({
                    name: String(fd.get('name')),
                    scopes: ['read', 'write'],
                  })) as { apiKey?: string }
                  if (created.apiKey) setMsg(`API key (copy now): ${created.apiKey}`)
                  invalidate('api-keys')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="name" label="Key name" required />
              <div className="flex items-end">
                <Button type="submit">Create key</Button>
              </div>
            </form>
            <div className="mt-2 flex flex-wrap gap-1">
              {(apiKeys.data as Array<{ id: string; revoked: boolean }> | undefined)
                ?.filter((k) => !k.revoked)
                .map((k) => (
                  <Button
                    key={k.id}
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      run.mutate(async () => {
                        await revokeApiKey(k.id)
                        invalidate('api-keys')
                      })
                    }
                  >
                    Revoke
                  </Button>
                ))}
            </div>
          </Card>

          <Card title="GDPR / privacy requests">
            <SimpleTable
              columns={['Type', 'Subject', 'Status', 'Created']}
              rows={(privacy.data as Array<Record<string, unknown>> | undefined)?.map((p) => [
                String(p.type),
                String(p.subjectName),
                String(p.status),
                String(p.createdAt).slice(0, 10),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createPrivacyRequest({
                    type: String(fd.get('type')),
                    subjectName: String(fd.get('subjectName')),
                    subjectEmail: String(fd.get('subjectEmail') || ''),
                  })
                  invalidate('privacy')
                  e.currentTarget.reset()
                })
              }}
            >
              <Select
                name="type"
                label="Type"
                options={[
                  { value: 'export', label: 'Export' },
                  { value: 'erasure', label: 'Erasure' },
                ]}
              />
              <Input name="subjectName" label="Subject name" required />
              <Input name="subjectEmail" label="Email" />
              <Button type="submit">Create request</Button>
            </form>
            <div className="mt-2 flex flex-wrap gap-1">
              {(privacy.data as Array<{ id: string; status: string }> | undefined)
                ?.filter((p) => p.status === 'pending')
                .map((p) => (
                  <Button
                    key={p.id}
                    size="sm"
                    onClick={() =>
                      run.mutate(async () => {
                        await completePrivacyRequest(p.id, 'completed')
                        invalidate('privacy')
                      })
                    }
                  >
                    Complete
                  </Button>
                ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'catalog' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Labor / service catalog">
            <SimpleTable
              columns={['Code', 'Name', 'Category', 'Duration', 'Rate']}
              rows={(labor.data as Array<Record<string, unknown>> | undefined)?.map((r) => [
                String(r.code),
                String(r.name),
                String(r.category),
                String(r.durationMin),
                String(r.laborRate),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createLaborItem({
                    code: String(fd.get('code')),
                    name: String(fd.get('name')),
                    category: String(fd.get('category') || 'general'),
                    durationMin: Number(fd.get('durationMin') || 60),
                    laborRate: Number(fd.get('laborRate')),
                  })
                  invalidate('catalog', 'labor')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="code" label="Code" required />
              <Input name="name" label="Name" required />
              <Input name="category" label="Category" />
              <Input name="durationMin" label="Minutes" type="number" defaultValue={60} />
              <Input name="laborRate" label="Labor rate" type="number" required />
              <Button type="submit">Add labor item</Button>
            </form>
          </Card>
          <Card title="Inspection / DVI templates">
            <SimpleTable
              columns={['Name', 'Areas', 'Active']}
              rows={(templates.data as Array<Record<string, unknown>> | undefined)?.map((t) => [
                String(t.name),
                Array.isArray(t.areas) ? (t.areas as string[]).join(', ') : '',
                String(t.isActive),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createInspectionTemplate({
                    name: String(fd.get('name')),
                    description: String(fd.get('description') || ''),
                    areas: String(fd.get('areas') || '')
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                  invalidate('catalog', 'templates')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="name" label="Template name" required />
              <Input name="description" label="Description" />
              <Textarea name="areas" label="Areas (comma-separated)" required />
              <Button type="submit">Add template</Button>
            </form>
          </Card>
          <Card title="Commission rules">
            <SimpleTable
              columns={['Name', 'Role', '%', 'Flat']}
              rows={(commissions.data as Array<Record<string, unknown>> | undefined)?.map((c) => [
                String(c.name),
                String(c.roleTarget),
                String(c.percent),
                String(c.flatAmount),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createCommission({
                    name: String(fd.get('name')),
                    roleTarget: String(fd.get('roleTarget') || 'technician'),
                    percent: Number(fd.get('percent') || 0),
                  })
                  invalidate('commissions')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="name" label="Rule name" required />
              <Input name="roleTarget" label="Role target" defaultValue="technician" />
              <Input name="percent" label="Percent" type="number" defaultValue={5} />
              <Button type="submit">Add rule</Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Stock movements">
            <SimpleTable
              columns={['Type', 'Part', 'Qty', 'From', 'To', 'When']}
              rows={(movements.data as Array<Record<string, unknown>> | undefined)?.map((m) => [
                String(m.type),
                String(m.sparePartId).slice(0, 8),
                String(m.qty),
                String(m.fromLocation),
                String(m.toLocation),
                String(m.createdAt).slice(0, 16),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createStockMovement({
                    sparePartId: String(fd.get('sparePartId')),
                    type: String(fd.get('type')),
                    qty: Number(fd.get('qty')),
                    fromLocation: String(fd.get('fromLocation') || ''),
                    toLocation: String(fd.get('toLocation') || ''),
                    notes: String(fd.get('notes') || ''),
                  })
                  invalidate('inventory', 'movements')
                  invalidate('parts')
                  e.currentTarget.reset()
                })
              }}
            >
              <Select
                name="sparePartId"
                label="Part"
                options={[{ value: '', label: 'Select…' }, ...partOptions]}
                required
              />
              <Select
                name="type"
                label="Type"
                options={[
                  { value: 'receipt', label: 'Receipt' },
                  { value: 'issue', label: 'Issue' },
                  { value: 'return', label: 'Return' },
                  { value: 'adjustment', label: 'Adjustment' },
                  { value: 'transfer', label: 'Transfer' },
                ]}
              />
              <Input name="qty" label="Qty" type="number" required />
              <Input name="fromLocation" label="From" />
              <Input name="toLocation" label="To" />
              <Input name="notes" label="Notes" />
              <Button type="submit">Post movement</Button>
            </form>
          </Card>
          <Card title="Cycle counts">
            <SimpleTable
              columns={['Part', 'System', 'Counted', 'Variance']}
              rows={(counts.data as Array<Record<string, unknown>> | undefined)?.map((c) => [
                String(c.sparePartId).slice(0, 8),
                String(c.systemQty),
                String(c.countedQty),
                String(c.variance),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createCycleCount({
                    sparePartId: String(fd.get('sparePartId')),
                    countedQty: Number(fd.get('countedQty')),
                    applyAdjustment: fd.get('applyAdjustment') === 'on',
                  })
                  invalidate('inventory', 'counts')
                  invalidate('parts')
                  e.currentTarget.reset()
                })
              }}
            >
              <Select
                name="sparePartId"
                label="Part"
                options={[{ value: '', label: 'Select…' }, ...partOptions]}
                required
              />
              <Input name="countedQty" label="Counted qty" type="number" required />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="applyAdjustment" defaultChecked />
                Apply stock adjustment
              </label>
              <Button type="submit">Save count</Button>
            </form>
          </Card>
          <Card title="Approvals" className="xl:col-span-2">
            <SimpleTable
              columns={['Type', 'Title', 'Amount', 'Status', 'Requested by']}
              rows={(approvals.data as Array<Record<string, unknown>> | undefined)?.map((a) => [
                String(a.type),
                String(a.title),
                String(a.amount),
                String(a.status),
                String(a.requestedBy),
              ]) ?? []}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {(approvals.data as Array<{ id: string; status: string }> | undefined)
                ?.filter((a) => a.status === 'pending')
                .map((a) => (
                  <div key={a.id} className="flex gap-1">
                    <Button
                      size="sm"
                      onClick={() =>
                        run.mutate(async () => {
                          await decideApproval(a.id, 'approved')
                          invalidate('approvals')
                        })
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        run.mutate(async () => {
                          await decideApproval(a.id, 'rejected')
                          invalidate('approvals')
                        })
                      }
                    >
                      Reject
                    </Button>
                  </div>
                ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'finance' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Chart of accounts">
            <SimpleTable
              columns={['Code', 'Name', 'Type']}
              rows={(accounts.data as Array<Record<string, unknown>> | undefined)?.map((a) => [
                String(a.code),
                String(a.name),
                String(a.type),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createChartAccount({
                    code: String(fd.get('code')),
                    name: String(fd.get('name')),
                    type: String(fd.get('type')),
                  })
                  invalidate('coa')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="code" label="Code" required />
              <Input name="name" label="Name" required />
              <Select
                name="type"
                label="Type"
                options={[
                  { value: 'asset', label: 'Asset' },
                  { value: 'liability', label: 'Liability' },
                  { value: 'equity', label: 'Equity' },
                  { value: 'revenue', label: 'Revenue' },
                  { value: 'expense', label: 'Expense' },
                ]}
              />
              <Button type="submit">Add account</Button>
            </form>
          </Card>
          <Card title="Credit notes">
            <SimpleTable
              columns={['Number', 'Customer', 'Amount', 'Reason']}
              rows={(credits.data as Array<Record<string, unknown>> | undefined)?.map((c) => [
                String(c.creditNumber),
                String(c.customerId).slice(0, 8),
                String(c.amount),
                String(c.reason),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createCreditNote({
                    customerId: String(fd.get('customerId')),
                    amount: Number(fd.get('amount')),
                    reason: String(fd.get('reason') || ''),
                  })
                  invalidate('credit-notes')
                  e.currentTarget.reset()
                })
              }}
            >
              <Select
                name="customerId"
                label="Customer"
                options={[{ value: '', label: 'Select…' }, ...customerOptions]}
                required
              />
              <Input name="amount" label="Amount" type="number" required />
              <Input name="reason" label="Reason" />
              <Button type="submit">Issue credit note</Button>
            </form>
          </Card>
          <Card title="Exchange rates">
            <SimpleTable
              columns={['From', 'To', 'Rate', 'Effective']}
              rows={(rates.data as Array<Record<string, unknown>> | undefined)?.map((r) => [
                String(r.fromCurrency),
                String(r.toCurrency),
                String(r.rate),
                String(r.effectiveAt).slice(0, 10),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createExchangeRate({
                    fromCurrency: String(fd.get('fromCurrency')),
                    toCurrency: String(fd.get('toCurrency')),
                    rate: Number(fd.get('rate')),
                  })
                  invalidate('fx')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="fromCurrency" label="From" defaultValue="USD" required />
              <Input name="toCurrency" label="To" defaultValue="SAR" required />
              <Input name="rate" label="Rate" type="number" step="0.0001" required />
              <Button type="submit">Add rate</Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'crm' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Consent">
            <SimpleTable
              columns={['Customer', 'Channel', 'Opted in']}
              rows={(consents.data as Array<Record<string, unknown>> | undefined)?.map((c) => [
                String(c.customerId).slice(0, 8),
                String(c.channel),
                String(c.optedIn),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await upsertConsent({
                    customerId: String(fd.get('customerId')),
                    channel: String(fd.get('channel')),
                    optedIn: fd.get('optedIn') === 'true',
                  })
                  invalidate('consents')
                })
              }}
            >
              <Select
                name="customerId"
                label="Customer"
                options={[{ value: '', label: 'Select…' }, ...customerOptions]}
                required
              />
              <Select
                name="channel"
                label="Channel"
                options={[
                  { value: 'whatsapp', label: 'WhatsApp' },
                  { value: 'sms', label: 'SMS' },
                  { value: 'email', label: 'Email' },
                  { value: 'push', label: 'Push' },
                ]}
              />
              <Select
                name="optedIn"
                label="Consent"
                options={[
                  { value: 'true', label: 'Opted in' },
                  { value: 'false', label: 'Opted out' },
                ]}
              />
              <Button type="submit">Save consent</Button>
            </form>
          </Card>
          <Card title="NPS surveys">
            <SimpleTable
              columns={['Score', 'Comment', 'When']}
              rows={(nps.data as Array<Record<string, unknown>> | undefined)?.map((n) => [
                String(n.score),
                String(n.comment),
                String(n.createdAt).slice(0, 10),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createNps({
                    score: Number(fd.get('score')),
                    comment: String(fd.get('comment') || ''),
                    customerId: String(fd.get('customerId') || '') || undefined,
                  })
                  invalidate('nps')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="score" label="Score 0-10" type="number" min={0} max={10} required />
              <Select
                name="customerId"
                label="Customer"
                options={[{ value: '', label: 'Optional…' }, ...customerOptions]}
              />
              <Input name="comment" label="Comment" />
              <Button type="submit">Add NPS</Button>
            </form>
          </Card>
          <Card title="Service reminders">
            <SimpleTable
              columns={['Customer', 'Due', 'Channel', 'Status']}
              rows={(reminders.data as Array<Record<string, unknown>> | undefined)?.map((r) => [
                String(r.customerId).slice(0, 8),
                String(r.dueAt).slice(0, 10),
                String(r.channel),
                String(r.status),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createReminder({
                    customerId: String(fd.get('customerId')),
                    dueAt: String(fd.get('dueAt')),
                    channel: String(fd.get('channel') || 'whatsapp'),
                    message: String(fd.get('message') || ''),
                  })
                  invalidate('reminders')
                  e.currentTarget.reset()
                })
              }}
            >
              <Select
                name="customerId"
                label="Customer"
                options={[{ value: '', label: 'Select…' }, ...customerOptions]}
                required
              />
              <Input name="dueAt" label="Due date" type="date" required />
              <Select
                name="channel"
                label="Channel"
                options={[
                  { value: 'whatsapp', label: 'WhatsApp' },
                  { value: 'sms', label: 'SMS' },
                  { value: 'email', label: 'Email' },
                ]}
              />
              <Input name="message" label="Message" />
              <Button type="submit">Schedule reminder</Button>
            </form>
          </Card>
          <Card title="Loyalty">
            {loyalty.data ? (
              <form
                className="grid gap-2 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  const fd = new FormData(e.currentTarget)
                  run.mutate(async () => {
                    await updateLoyalty({
                      name: String(fd.get('name')),
                      pointsPerSar: Number(fd.get('pointsPerSar') || 1),
                      isActive: fd.get('isActive') === 'true',
                    })
                    invalidate('loyalty')
                  })
                }}
              >
                <Input
                  name="name"
                  label="Program name"
                  defaultValue={(loyalty.data as { name?: string }).name}
                />
                <Input
                  name="pointsPerSar"
                  label="Points per SAR"
                  type="number"
                  defaultValue={(loyalty.data as { pointsPerSar?: number }).pointsPerSar ?? 1}
                />
                <Select
                  name="isActive"
                  label="Active"
                  defaultValue={String((loyalty.data as { isActive?: boolean }).isActive ?? true)}
                  options={[
                    { value: 'true', label: 'Active' },
                    { value: 'false', label: 'Inactive' },
                  ]}
                />
                <Button type="submit">Save loyalty</Button>
              </form>
            ) : (
              <p className="text-sm text-steel-500">Loading loyalty…</p>
            )}
          </Card>
        </div>
      )}

      {tab === 'integrations' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Integration registry">
            <SimpleTable
              columns={['Provider', 'Category', 'Enabled', 'Sandbox', 'Health']}
              rows={(integrations.data as Array<Record<string, unknown>> | undefined)?.map((i) => [
                String(i.provider),
                String(i.category),
                String(i.enabled),
                String(i.sandboxMode),
                String(i.healthStatus),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await upsertIntegration({
                    provider: String(fd.get('provider')),
                    category: String(fd.get('category')),
                    enabled: fd.get('enabled') === 'true',
                    sandboxMode: fd.get('sandboxMode') === 'true',
                    credentials: { apiKey: String(fd.get('apiKey') || '') },
                  })
                  invalidate('integrations')
                })
              }}
            >
              <Input name="provider" label="Provider" required />
              <Select
                name="category"
                label="Category"
                options={[
                  { value: 'payment', label: 'Payment' },
                  { value: 'accounting', label: 'Accounting' },
                  { value: 'messaging', label: 'Messaging' },
                  { value: 'other', label: 'Other' },
                ]}
              />
              <Select
                name="enabled"
                label="Enabled"
                options={[
                  { value: 'true', label: 'On' },
                  { value: 'false', label: 'Off' },
                ]}
              />
              <Select
                name="sandboxMode"
                label="Sandbox"
                options={[
                  { value: 'true', label: 'Sandbox' },
                  { value: 'false', label: 'Live' },
                ]}
              />
              <Input name="apiKey" label="Credential / API key" />
              <Button type="submit">Save integration</Button>
            </form>
          </Card>
          <Card title="Webhooks">
            <SimpleTable
              columns={['URL', 'Events', 'Active']}
              rows={(webhooks.data as Array<Record<string, unknown>> | undefined)?.map((w) => [
                String(w.url),
                Array.isArray(w.events) ? (w.events as string[]).join(',') : '',
                String(w.isActive),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createWebhook({
                    url: String(fd.get('url')),
                    events: String(fd.get('events') || 'job.updated')
                      .split(',')
                      .map((s) => s.trim()),
                  })
                  invalidate('webhooks')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="url" label="Endpoint URL" required />
              <Input name="events" label="Events (comma-separated)" defaultValue="job.updated,invoice.paid" />
              <Button type="submit">Add webhook</Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Templates">
            <SimpleTable
              columns={['Key', 'Channel', 'Subject']}
              rows={(notifTemplates.data as Array<Record<string, unknown>> | undefined)?.map(
                (t) => [String(t.key), String(t.channel), String(t.subject)],
              ) ?? []}
            />
            <form
              className="mt-3 grid gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await upsertNotificationTemplate({
                    key: String(fd.get('key')),
                    channel: String(fd.get('channel')),
                    subject: String(fd.get('subject') || ''),
                    body: String(fd.get('body')),
                  })
                  invalidate('notif-templates')
                })
              }}
            >
              <Input name="key" label="Key" required />
              <Select
                name="channel"
                label="Channel"
                options={[
                  { value: 'push', label: 'Push' },
                  { value: 'sms', label: 'SMS' },
                  { value: 'email', label: 'Email' },
                  { value: 'whatsapp', label: 'WhatsApp' },
                ]}
              />
              <Input name="subject" label="Subject" />
              <Textarea name="body" label="Body" required />
              <Button type="submit">Save template</Button>
            </form>
          </Card>
          <Card title="Alert rules">
            <SimpleTable
              columns={['Name', 'Event', 'Threshold', 'Channels']}
              rows={(alertRules.data as Array<Record<string, unknown>> | undefined)?.map((r) => [
                String(r.name),
                String(r.eventType),
                String(r.threshold),
                Array.isArray(r.channels) ? (r.channels as string[]).join(',') : '',
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createAlertRule({
                    name: String(fd.get('name')),
                    eventType: String(fd.get('eventType')),
                    threshold: Number(fd.get('threshold') || 0),
                    channels: ['push'],
                  })
                  invalidate('alert-rules')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="name" label="Name" required />
              <Select
                name="eventType"
                label="Event"
                options={[
                  { value: 'low_stock', label: 'Low stock' },
                  { value: 'job_overdue', label: 'Job overdue' },
                  { value: 'failed_payment', label: 'Failed payment' },
                  { value: 'sla_breach', label: 'SLA breach' },
                ]}
              />
              <Input name="threshold" label="Threshold" type="number" />
              <Button type="submit">Add rule</Button>
            </form>
          </Card>
          <Card title="Delivery logs / broadcast" className="xl:col-span-2">
            <SimpleTable
              columns={['Channel', 'Recipient', 'Status', 'When']}
              rows={(notifLogs.data as Array<Record<string, unknown>> | undefined)?.map((l) => [
                String(l.channel),
                String(l.recipient),
                String(l.status),
                String(l.createdAt).slice(0, 16),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await broadcastNotification({
                    channel: String(fd.get('channel')),
                    recipient: String(fd.get('recipient')),
                    subject: String(fd.get('subject') || ''),
                    body: String(fd.get('body')),
                  })
                  invalidate('notif-logs')
                  e.currentTarget.reset()
                })
              }}
            >
              <Select
                name="channel"
                label="Channel"
                options={[
                  { value: 'push', label: 'Push' },
                  { value: 'sms', label: 'SMS' },
                  { value: 'email', label: 'Email' },
                  { value: 'whatsapp', label: 'WhatsApp' },
                ]}
              />
              <Input name="recipient" label="Recipient" required />
              <Input name="subject" label="Subject" />
              <Textarea name="body" label="Body" required />
              <Button type="submit">Broadcast</Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'locale' && (
        <Card title="Translation overrides">
          <SimpleTable
            columns={['Locale', 'Key', 'Value']}
            rows={(translations.data as Array<Record<string, unknown>> | undefined)?.map((t) => [
              String(t.locale),
              String(t.key),
              String(t.value),
            ]) ?? []}
          />
          <form
            className="mt-3 grid gap-2 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault()
              const fd = new FormData(e.currentTarget)
              run.mutate(async () => {
                await upsertTranslation({
                  locale: String(fd.get('locale')),
                  key: String(fd.get('key')),
                  value: String(fd.get('value')),
                })
                invalidate('translations')
                e.currentTarget.reset()
              })
            }}
          >
            <Select
              name="locale"
              label="Locale"
              options={[
                { value: 'en', label: 'English' },
                { value: 'ar', label: 'Arabic' },
              ]}
            />
            <Input name="key" label="Key" required />
            <Input name="value" label="Value" required />
            <Button type="submit">Save string</Button>
          </form>
        </Card>
      )}

      {tab === 'sync' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Mobile devices">
            <SimpleTable
              columns={['Device', 'Platform', 'Version', 'Revoked']}
              rows={(devices.data as Array<Record<string, unknown>> | undefined)?.map((d) => [
                String(d.deviceId),
                String(d.platform),
                String(d.appVersion),
                String(d.revoked),
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await registerDevice({
                    deviceId: String(fd.get('deviceId')),
                    platform: String(fd.get('platform') || 'android'),
                    appVersion: String(fd.get('appVersion') || '1.0.0'),
                  })
                  invalidate('devices')
                  e.currentTarget.reset()
                })
              }}
            >
              <Input name="deviceId" label="Device ID" required />
              <Select
                name="platform"
                label="Platform"
                options={[
                  { value: 'android', label: 'Android' },
                  { value: 'ios', label: 'iOS' },
                ]}
              />
              <Input name="appVersion" label="App version" defaultValue="1.0.0" />
              <Button type="submit">Register</Button>
            </form>
            <div className="mt-2 flex flex-wrap gap-1">
              {(devices.data as Array<{ id: string; revoked: boolean }> | undefined)
                ?.filter((d) => !d.revoked)
                .map((d) => (
                  <Button
                    key={d.id}
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      run.mutate(async () => {
                        await revokeDevice(d.id)
                        invalidate('devices')
                      })
                    }
                  >
                    Revoke
                  </Button>
                ))}
            </div>
          </Card>
          <Card title="Sync conflicts">
            <SimpleTable
              columns={['Entity', 'Resolution', 'Device', 'When']}
              rows={(conflicts.data as Array<Record<string, unknown>> | undefined)?.map((c) => [
                `${c.entityType}:${String(c.entityId).slice(0, 6)}`,
                String(c.resolution),
                String(c.deviceId),
                String(c.createdAt).slice(0, 16),
              ]) ?? []}
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {(conflicts.data as Array<{ id: string; resolution: string }> | undefined)
                ?.filter((c) => c.resolution === 'pending')
                .map((c) => (
                  <Button
                    key={c.id}
                    size="sm"
                    onClick={() =>
                      run.mutate(async () => {
                        await resolveSyncConflict(c.id, 'server_wins')
                        invalidate('conflicts')
                      })
                    }
                  >
                    Resolve server wins
                  </Button>
                ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'ops' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="System health">
            {health.data ? (
              <div className="space-y-1 text-sm">
                <p>
                  Status:{' '}
                  <Badge tone={(health.data as { status: string }).status === 'ok' ? 'green' : 'amber'}>
                    {(health.data as { status: string }).status}
                  </Badge>
                </p>
                <pre className="overflow-x-auto rounded bg-steel-50 p-3 text-xs">
                  {JSON.stringify(health.data, null, 2)}
                </pre>
              </div>
            ) : (
              <p className="text-sm text-steel-500">Loading…</p>
            )}
          </Card>
          <Card title="App releases">
            <SimpleTable
              columns={['Platform', 'Version', 'Force', 'Rollout']}
              rows={(releases.data as Array<Record<string, unknown>> | undefined)?.map((r) => [
                String(r.platform),
                String(r.version),
                String(r.forceUpdate),
                `${r.rolloutPct}%`,
              ]) ?? []}
            />
            <form
              className="mt-3 grid gap-2 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                run.mutate(async () => {
                  await createRelease({
                    platform: String(fd.get('platform')),
                    version: String(fd.get('version')),
                    forceUpdate: fd.get('forceUpdate') === 'on',
                    notes: String(fd.get('notes') || ''),
                  })
                  invalidate('releases')
                  e.currentTarget.reset()
                })
              }}
            >
              <Select
                name="platform"
                label="Platform"
                options={[
                  { value: 'admin', label: 'Admin' },
                  { value: 'android', label: 'Android' },
                  { value: 'ios', label: 'iOS' },
                ]}
              />
              <Input name="version" label="Version" required />
              <Input name="notes" label="Notes" />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="forceUpdate" />
                Force update
              </label>
              <Button type="submit">Publish release</Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  )
}
