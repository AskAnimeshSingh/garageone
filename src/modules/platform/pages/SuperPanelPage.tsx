import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import {
  changeSubscription,
  createOwner,
  createPlatformUser,
  createWorkshop,
  getPlatformOverview,
  listAllWorkshops,
  listOwners,
  listPlatformAudit,
  listPlatformUsers,
  listPlans,
  updateOwner,
  updatePlatformUser,
  updateWorkshop,
  upsertPlan,
  type OwnerRow,
  type PlatformWorkshopRow,
  type PlatformUserRow,
} from '@/shared/api/platformApi'
import {
  brandingAssetUrl,
  clearOwnerLogo,
  clearPlatformLogo,
  getOwnerBranding,
  getPlatformBranding,
  updateOwnerBranding,
  updatePlatformBranding,
  uploadOwnerLogo,
  uploadPlatformLogo,
  type BrandingSlot,
  type SystemSettings,
} from '@/shared/api/systemApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Badge } from '@/shared/components/ui/Badge'

const PLAN_MODULES = [
  { id: 'operations', label: 'Operations' },
  { id: 'parts', label: 'Spare Parts & Purchase' },
  { id: 'accounting', label: 'Accounting' },
  { id: 'hr', label: 'Human Resource' },
  { id: 'crm', label: 'CRM & Marketing' },
  { id: 'reports', label: 'Reports' },
  { id: 'all', label: 'All modules' },
] as const

const TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'owners', label: 'Owners' },
  { id: 'workshops', label: 'Workshops' },
  { id: 'plans', label: 'Plans' },
  { id: 'branding', label: 'Branding' },
  { id: 'subscriptions', label: 'Subscriptions' },
  { id: 'users', label: 'Platform Users' },
  { id: 'audit', label: 'Audit' },
] as const

type TabId = (typeof TABS)[number]['id']

function stateTone(state: string): 'green' | 'amber' | 'red' | 'slate' {
  if (state === 'active') return 'green'
  if (state === 'trial') return 'amber'
  if (state === 'expired' || state === 'suspended') return 'red'
  return 'slate'
}

function StateBadge({ state }: { state: string }) {
  return <Badge tone={stateTone(state)}>{state}</Badge>
}

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <Card>
      <p className="text-xs uppercase tracking-wide text-steel-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-steel-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-steel-500">{hint}</p>}
    </Card>
  )
}

function Table({
  columns,
  rows,
  empty = 'No records yet.',
}: {
  columns: string[]
  rows: Array<Array<ReactNode>>
  empty?: string
}) {
  if (!rows.length) return <p className="text-sm text-steel-500">{empty}</p>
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
            <tr key={i} className="align-top">
              {row.map((cell, j) => (
                <td key={j} className="py-2 pr-3">
                  {cell ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function logoUrl(url: string | null | undefined, version: number) {
  const absolute = brandingAssetUrl(url)
  if (!absolute) return null
  return absolute.includes('?') ? `${absolute}&v=${version}` : `${absolute}?v=${version}`
}

function LogoUpload({
  label,
  url,
  busy,
  onUpload,
  onClear,
}: {
  label: string
  url: string | null | undefined
  busy: boolean
  onUpload: (file: File) => void
  onClear: () => void
}) {
  return (
    <div className="rounded-md border border-steel-200 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-steel-500">{label}</p>
      <div className="mt-2 flex h-14 items-center justify-center rounded bg-steel-50">
        {url ? (
          <img src={url} alt="" className="max-h-12 max-w-full object-contain" />
        ) : (
          <span className="text-xs text-steel-400">No image</span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center rounded-md border border-steel-200 px-2.5 py-1.5 text-xs font-medium text-steel-700 hover:bg-steel-50">
          Upload
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onUpload(file)
              e.target.value = ''
            }}
          />
        </label>
        {url && (
          <Button size="sm" variant="secondary" type="button" disabled={busy} onClick={onClear}>
            Clear
          </Button>
        )}
      </div>
    </div>
  )
}

function BrandingEditor({
  title,
  subtitle,
  settings,
  busy,
  onSave,
  onUpload,
  onClear,
}: {
  title: string
  subtitle?: string
  settings?: SystemSettings
  busy: boolean
  onSave: (patch: Record<string, unknown>) => void
  onUpload: (file: File, slot: BrandingSlot) => void
  onClear: (slot: BrandingSlot) => void
}) {
  if (!settings) {
    return (
      <Card title={title}>
        <p className="text-sm text-steel-500">Select an owner to configure branding.</p>
      </Card>
    )
  }
  const version = settings.cacheVersion ?? 1
  return (
    <Card title={title}>
      {subtitle && <p className="mb-3 text-sm text-steel-500">{subtitle}</p>}
      <form
        key={settings.updatedAt}
        className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault()
          const fd = new FormData(e.currentTarget)
          onSave({
            appName: String(fd.get('appName') || ''),
            tagline: String(fd.get('tagline') || ''),
            primaryColor: String(fd.get('primaryColor') || '#3075D4'),
            customDomain: String(fd.get('customDomain') || ''),
            supportEmail: String(fd.get('supportEmail') || ''),
            supportPhone: String(fd.get('supportPhone') || ''),
            sloganWorkshop: String(fd.get('sloganWorkshop') || ''),
            sloganCustomer: String(fd.get('sloganCustomer') || ''),
            defaultLanguage: String(fd.get('defaultLanguage') || 'en'),
            currency: String(fd.get('currency') || 'SAR'),
            timezone: String(fd.get('timezone') || 'Asia/Riyadh'),
            maintenanceMode: fd.get('maintenanceMode') === 'on',
            maintenanceMessage: String(fd.get('maintenanceMessage') || ''),
          })
        }}
      >
        <Input name="appName" label="Brand name (sidebar title)" defaultValue={settings.appName} required />
        <Input name="tagline" label="Tagline" defaultValue={settings.tagline} />
        <Input
          name="customDomain"
          label="Custom domain"
          placeholder="garage.brand.com"
          defaultValue={settings.customDomain ?? ''}
        />
        <Input name="primaryColor" label="Primary color" type="color" defaultValue={settings.primaryColor} />
        <Input name="supportEmail" label="Support email" defaultValue={settings.supportEmail} />
        <Input name="supportPhone" label="Support phone" defaultValue={settings.supportPhone} />
        <Input name="currency" label="Currency" defaultValue={settings.currency} />
        <Input name="timezone" label="Timezone" defaultValue={settings.timezone} />
        <Select
          name="defaultLanguage"
          label="Default language"
          defaultValue={settings.defaultLanguage ?? 'en'}
          options={[
            { value: 'en', label: 'English' },
            { value: 'ar', label: 'Arabic' },
          ]}
        />
        <Input
          name="sloganWorkshop"
          label="Login slogan"
          defaultValue={settings.sloganWorkshop}
          className="sm:col-span-2"
        />
        <Input
          name="sloganCustomer"
          label="Customer app slogan"
          defaultValue={settings.sloganCustomer}
          className="sm:col-span-2"
        />
        <label className="flex items-center gap-2 text-sm text-steel-700">
          <input type="checkbox" name="maintenanceMode" defaultChecked={settings.maintenanceMode} />
          Maintenance mode
        </label>
        <Input
          name="maintenanceMessage"
          label="Maintenance message"
          defaultValue={settings.maintenanceMessage}
          className="sm:col-span-2"
        />
        <div className="flex items-end">
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save branding'}
          </Button>
        </div>
      </form>

      <div className="mt-4 grid gap-3 border-t border-steel-100 pt-4 sm:grid-cols-2 xl:grid-cols-4">
        <LogoUpload
          label="Sidebar logo"
          url={logoUrl(settings.logoSidebarUrl, version)}
          busy={busy}
          onUpload={(file) => onUpload(file, 'sidebar')}
          onClear={() => onClear('sidebar')}
        />
        <LogoUpload
          label="Login logo"
          url={logoUrl(settings.logoLoginUrl, version)}
          busy={busy}
          onUpload={(file) => onUpload(file, 'login')}
          onClear={() => onClear('login')}
        />
        <LogoUpload
          label="Favicon"
          url={logoUrl(settings.faviconUrl, version)}
          busy={busy}
          onUpload={(file) => onUpload(file, 'favicon')}
          onClear={() => onClear('favicon')}
        />
        <LogoUpload
          label="Login hero image"
          url={logoUrl(settings.loginHeroUrl, version)}
          busy={busy}
          onUpload={(file) => onUpload(file, 'hero')}
          onClear={() => onClear('hero')}
        />
      </div>
    </Card>
  )
}

export function SuperPanelPage() {
  const { tab: tabParam } = useParams<{ tab?: string }>()
  const tab: TabId = (TABS.find((t) => t.id === tabParam)?.id ?? 'dashboard') as TabId
  const qc = useQueryClient()
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [showOwnerForm, setShowOwnerForm] = useState(false)
  const [editingOwner, setEditingOwner] = useState<OwnerRow | null>(null)
  const [workshopOwnerFilter, setWorkshopOwnerFilter] = useState('')
  const [editingWorkshop, setEditingWorkshop] = useState<PlatformWorkshopRow | null>(null)
  const [showWorkshopForm, setShowWorkshopForm] = useState(false)
  const [brandingOwnerId, setBrandingOwnerId] = useState('')
  const [planFeatures, setPlanFeatures] = useState<string[]>(['operations', 'parts', 'reports'])
  const [editingPlanCode, setEditingPlanCode] = useState<string | null>(null)

  const overview = useQuery({ queryKey: ['platform', 'overview'], queryFn: getPlatformOverview })
  const owners = useQuery({ queryKey: ['platform', 'owners'], queryFn: listOwners })
  const workshops = useQuery({
    queryKey: ['platform', 'workshops', workshopOwnerFilter],
    queryFn: () => listAllWorkshops(workshopOwnerFilter || undefined),
  })
  const plans = useQuery({ queryKey: ['platform', 'plans'], queryFn: listPlans })
  const platformUsers = useQuery({
    queryKey: ['platform', 'users'],
    queryFn: listPlatformUsers,
  })
  const audit = useQuery({
    queryKey: ['platform', 'audit'],
    queryFn: () => listPlatformAudit(200),
    enabled: tab === 'audit',
  })
  const platformBranding = useQuery({
    queryKey: ['platform', 'branding', 'platform'],
    queryFn: getPlatformBranding,
    enabled: tab === 'branding',
  })
  const ownerBranding = useQuery({
    queryKey: ['platform', 'branding', 'owner', brandingOwnerId],
    queryFn: () => getOwnerBranding(brandingOwnerId),
    enabled: tab === 'branding' && Boolean(brandingOwnerId),
  })

  const ownerList = (owners.data ?? []) as OwnerRow[]
  const planList = (plans.data ?? []) as Array<{
    code: string
    name: string
    description: string
    priceMonthly: number
    billingCycle: string
    maxUsers: number
    maxVehicles: number
    maxLocations: number
    storageGb: number
    features: string[]
    isActive: boolean
  }>
  const ownerOptions = useMemo(
    () => ownerList.map((o) => ({ value: o.id, label: o.companyName || o.name })),
    [ownerList],
  )

  useEffect(() => {
    if (!brandingOwnerId && ownerList.length) {
      setBrandingOwnerId(ownerList[0]!.id)
    }
  }, [brandingOwnerId, ownerList])
  const planOptions = useMemo(
    () =>
      planList
        .filter((p) => p.isActive)
        .map((p) => ({
          value: p.code,
          label: `${p.name} — ${p.priceMonthly}/mo · ${(p.features ?? []).join(', ') || 'no modules'}`,
        })),
    [planList],
  )

  const run = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => {
      setErr(null)
      setMsg('Saved')
      void qc.invalidateQueries({ queryKey: ['platform'] })
      void qc.invalidateQueries({ queryKey: ['system', 'branding'] })
    },
    onError: (e) => {
      setMsg(null)
      setErr(getApiErrorMessage(e))
    },
  })

  const o = overview.data
  const ownersRows = ownerList.map((owner) => [
    <div key={`${owner.id}-name`}>
      <p className="font-medium text-steel-900">{owner.companyName || owner.name}</p>
      <p className="text-xs text-steel-500">
        Owner: {owner.ownerName || '—'} · {owner.ownerEmail || '—'}
      </p>
    </div>,
    <StateBadge key={`${owner.id}-state`} state={owner.subscriptionState} />,
    owner.planCode,
    owner.subscriptionEndsAt
      ? new Date(owner.subscriptionEndsAt).toLocaleDateString()
      : '—',
    `${owner.workshops} workshop(s) · ${owner.users} user(s)`,
    <div key={`${owner.id}-actions`} className="flex flex-wrap gap-1">
      <Button size="sm" variant="secondary" type="button" onClick={() => setEditingOwner(owner)}>
        Edit
      </Button>
      {owner.subscriptionState === 'suspended' ? (
        <Button
          size="sm"
          type="button"
          disabled={run.isPending}
          onClick={() =>
            run.mutate(() =>
              changeSubscription(owner.id, {
                action: 'reactivate',
                note: 'Reactivated from Super Panel',
              }),
            )
          }
        >
          Reactivate
        </Button>
      ) : (
        <Button
          size="sm"
          variant="danger"
          type="button"
          disabled={run.isPending}
          onClick={() => {
            const reason = window.prompt('Reason for suspension?') ?? 'Suspended from Super Panel'
            run.mutate(() =>
              changeSubscription(owner.id, {
                action: 'suspend',
                note: reason,
              }),
            )
          }}
        >
          Suspend
        </Button>
      )}
    </div>,
  ])

  const workshopRows = ((workshops.data ?? []) as PlatformWorkshopRow[]).map((w) => [
    <div key={`${w.id}-name`}>
      <p className="font-medium text-steel-900">{w.name}</p>
      <p className="text-xs text-steel-500">
        {[w.code, w.city, w.phone].filter(Boolean).join(' · ') || '—'}
      </p>
    </div>,
    w.tenant?.companyName || w.tenant?.name || '—',
    w.tenant?.planCode || '—',
    `${w._count?.users ?? 0} user(s)`,
    <Badge key={`${w.id}-status`} tone={w.isActive ? 'green' : 'slate'}>
      {w.isActive ? 'active' : 'inactive'}
    </Badge>,
    <Button
      key={`${w.id}-edit`}
      size="sm"
      variant="secondary"
      type="button"
      onClick={() => setEditingWorkshop(w)}
    >
      Edit
    </Button>,
  ])

  const userRows = ((platformUsers.data ?? []) as PlatformUserRow[]).map((u) => [
    u.name,
    u.email,
    u.roleName || u.role,
    <Badge key={`${u.id}-status`} tone={u.isActive ? 'green' : 'slate'}>
      {u.isActive ? 'active' : 'inactive'}
    </Badge>,
    new Date(u.createdAt).toLocaleDateString(),
    <div key={`${u.id}-actions`} className="flex gap-1">
      <Button
        size="sm"
        variant="secondary"
        type="button"
        disabled={run.isPending}
        onClick={() => {
          const password = window.prompt('New password (min 6 chars)?')
          if (!password) return
          run.mutate(() => updatePlatformUser(u.id, { password }))
        }}
      >
        Reset password
      </Button>
      <Button
        size="sm"
        variant={u.isActive ? 'danger' : 'secondary'}
        type="button"
        disabled={run.isPending}
        onClick={() =>
          run.mutate(() => updatePlatformUser(u.id, { isActive: !u.isActive }))
        }
      >
        {u.isActive ? 'Deactivate' : 'Activate'}
      </Button>
    </div>,
  ])

  return (
    <div>
      <PageHeader
        title="Super Panel"
        subtitle="Sell and control GarageOne: owners, workshops, plans and subscriptions. No garage operations."
        actions={
          tab === 'owners' ? (
            <Button type="button" onClick={() => setShowOwnerForm((v) => !v)}>
              {showOwnerForm ? 'Close form' : 'Onboard owner'}
            </Button>
          ) : tab === 'workshops' ? (
            <Button type="button" onClick={() => setShowWorkshopForm((v) => !v)}>
              {showWorkshopForm ? 'Close form' : 'Add workshop'}
            </Button>
          ) : undefined
        }
      />

      {msg && <p className="mb-3 text-sm text-green-700">{msg}</p>}
      {err && <p className="mb-3 text-sm text-danger-500">{err}</p>}

      {tab === 'dashboard' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Active owners"
              value={o?.activeOwners ?? '—'}
              hint={`${o?.owners ?? 0} owner accounts total`}
            />
            <Stat
              label="Suspended / expired"
              value={`${o?.suspendedOwners ?? 0} / ${o?.expiredOwners ?? 0}`}
              hint="Workshop login is blocked"
            />
            <Stat
              label="Workshops"
              value={o?.workshops ?? '—'}
              hint={`${o?.activeWorkshops ?? 0} active`}
            />
            <Stat
              label="Renewals due (30d)"
              value={o?.renewalsDue ?? '—'}
              hint="Follow up from Subscriptions"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card title="Plan mix">
              <Table
                columns={['Plan', 'Owners', 'Monthly']}
                rows={(o?.planMix ?? []).map((p) => [
                  p.name,
                  p.owners,
                  `${p.priceMonthly}`,
                ])}
              />
            </Card>
            <Card title="Recent owners">
              <Table
                columns={['Owner', 'Plan', 'State', 'Ends']}
                rows={(o?.recentOwners ?? []).map((r) => [
                  <div key={r.id}>
                    <p className="font-medium">{r.name}</p>
                    <p className="text-xs text-steel-500">{r.ownerEmail}</p>
                  </div>,
                  r.planCode,
                  <StateBadge key={`${r.id}-state`} state={r.subscriptionState} />,
                  r.subscriptionEndsAt
                    ? new Date(r.subscriptionEndsAt).toLocaleDateString()
                    : '—',
                ])}
              />
            </Card>
          </div>

          <Card title="Quick links">
            <div className="flex flex-wrap gap-3 text-sm">
              <Link className="font-medium text-steel-700 hover:underline" to="/platform/owners">
                Manage owners
              </Link>
              <Link
                className="font-medium text-steel-700 hover:underline"
                to="/platform/subscriptions"
              >
                Manage subscriptions
              </Link>
              <Link className="font-medium text-steel-700 hover:underline" to="/platform/plans">
                Plan catalogue
              </Link>
            </div>
          </Card>
        </div>
      )}

      {tab === 'owners' && (
        <div className="space-y-4">
          {showOwnerForm && (
            <Card title="Onboard workshop owner">
              <form
                className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  const fd = new FormData(e.currentTarget)
                  const form = e.currentTarget
                  run.mutate(async () => {
                    await createOwner({
                      companyName: String(fd.get('companyName')),
                      ownerName: String(fd.get('ownerName')),
                      ownerEmail: String(fd.get('ownerEmail')),
                      ownerPassword: String(fd.get('ownerPassword')),
                      ownerPhone: String(fd.get('ownerPhone') || ''),
                      planCode: String(fd.get('planCode') || 'starter'),
                      subscriptionEndsAt: String(fd.get('subscriptionEndsAt') || '') || undefined,
                    })
                    form.reset()
                    setShowOwnerForm(false)
                    setMsg('Owner onboarded')
                  })
                }}
              >
                <Input name="companyName" label="Company / garage name" required />
                <Input name="ownerName" label="Owner name" required />
                <Input name="ownerEmail" label="Owner login email" type="email" required />
                <Input name="ownerPassword" label="Temporary password" required />
                <Input name="ownerPhone" label="Owner phone" />
                <Select
                  name="planCode"
                  label="Plan"
                  options={planOptions.length ? planOptions : [{ value: 'starter', label: 'Starter' }]}
                />
                <Input
                  name="subscriptionEndsAt"
                  label="Subscription ends"
                  type="date"
                  defaultValue={new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
                    .toISOString()
                    .slice(0, 10)}
                />
                <div className="flex items-end">
                  <Button type="submit" disabled={run.isPending}>
                    {run.isPending ? 'Creating…' : 'Create owner'}
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {editingOwner && (
            <Card title={`Edit owner — ${editingOwner.companyName}`}>
              <form
                className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  const fd = new FormData(e.currentTarget)
                  run.mutate(async () => {
                    await updateOwner(editingOwner.id, {
                      companyName: String(fd.get('companyName')),
                      ownerName: String(fd.get('ownerName')),
                      ownerEmail: String(fd.get('ownerEmail')),
                      ownerPhone: String(fd.get('ownerPhone') || ''),
                      planCode: String(fd.get('planCode')),
                      subscriptionEndsAt: String(fd.get('subscriptionEndsAt') || '') || null,
                      status: String(fd.get('status')),
                      suspendedReason: String(fd.get('suspendedReason') || ''),
                    })
                    setEditingOwner(null)
                    setMsg('Owner updated')
                  })
                }}
              >
                <Input name="companyName" label="Company" defaultValue={editingOwner.companyName} required />
                <Input name="ownerName" label="Owner name" defaultValue={editingOwner.ownerName} required />
                <Input name="ownerEmail" label="Owner email" type="email" defaultValue={editingOwner.ownerEmail} />
                <Input name="ownerPhone" label="Phone" defaultValue={editingOwner.ownerPhone} />
                <Select
                  name="planCode"
                  label="Plan"
                  defaultValue={editingOwner.planCode}
                  options={planOptions}
                />
                <Select
                  name="status"
                  label="Account status"
                  defaultValue={editingOwner.status}
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'suspended', label: 'Suspended' },
                  ]}
                />
                <Input
                  name="subscriptionEndsAt"
                  label="Subscription ends"
                  type="date"
                  defaultValue={editingOwner.subscriptionEndsAt?.slice(0, 10) ?? ''}
                />
                <Input
                  name="suspendedReason"
                  label="Suspension reason"
                  defaultValue={editingOwner.suspendedReason}
                />
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={run.isPending}>
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setEditingOwner(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          )}

          <Card title="Workshop owners">
            <Table
              columns={['Owner', 'Status', 'Plan', 'Subscription ends', 'Usage', 'Actions']}
              rows={ownersRows}
            />
          </Card>
        </div>
      )}

      {tab === 'workshops' && (
        <div className="space-y-4">
          {showWorkshopForm && (
            <Card title="Add workshop under an owner">
              <form
                className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  const fd = new FormData(e.currentTarget)
                  const form = e.currentTarget
                  run.mutate(async () => {
                    await createWorkshop({
                      tenantId: String(fd.get('tenantId')),
                      name: String(fd.get('name')),
                      code: String(fd.get('code') || ''),
                      address: String(fd.get('address') || ''),
                      city: String(fd.get('city') || ''),
                      phone: String(fd.get('phone') || ''),
                      bayCount: Number(fd.get('bayCount') || 4),
                    })
                    form.reset()
                    setShowWorkshopForm(false)
                    setMsg('Workshop created')
                  })
                }}
              >
                <Select
                  name="tenantId"
                  label="Owner"
                  options={[{ value: '', label: 'Select owner…' }, ...ownerOptions]}
                  required
                />
                <Input name="name" label="Workshop name" required />
                <Input name="code" label="Workshop code" />
                <Input name="city" label="City" />
                <Input name="phone" label="Phone" />
                <Input name="address" label="Address" />
                <Input name="bayCount" label="Bays" type="number" defaultValue={4} />
                <div className="flex items-end">
                  <Button type="submit" disabled={run.isPending}>
                    Add workshop
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {editingWorkshop && (
            <Card title={`Edit workshop — ${editingWorkshop.name}`}>
              <form
                className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  const fd = new FormData(e.currentTarget)
                  run.mutate(async () => {
                    await updateWorkshop(editingWorkshop.id, {
                      name: String(fd.get('name')),
                      code: String(fd.get('code') || ''),
                      city: String(fd.get('city') || ''),
                      phone: String(fd.get('phone') || ''),
                      address: String(fd.get('address') || ''),
                      bayCount: Number(fd.get('bayCount') || 4),
                      isActive: fd.get('isActive') === 'true',
                    })
                    setEditingWorkshop(null)
                    setMsg('Workshop updated')
                  })
                }}
              >
                <Input name="name" label="Workshop name" defaultValue={editingWorkshop.name} required />
                <Input name="code" label="Code" defaultValue={editingWorkshop.code} />
                <Input name="city" label="City" defaultValue={editingWorkshop.city} />
                <Input name="phone" label="Phone" defaultValue={editingWorkshop.phone} />
                <Input name="address" label="Address" defaultValue={editingWorkshop.address} />
                <Input
                  name="bayCount"
                  label="Bays"
                  type="number"
                  defaultValue={editingWorkshop.bayCount}
                />
                <Select
                  name="isActive"
                  label="Status"
                  defaultValue={editingWorkshop.isActive ? 'true' : 'false'}
                  options={[
                    { value: 'true', label: 'Active' },
                    { value: 'false', label: 'Inactive' },
                  ]}
                />
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={run.isPending}>
                    Save
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setEditingWorkshop(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Card>
          )}

          <Card title="Workshops">
            <div className="mb-3 max-w-xs">
              <Select
                label="Filter by owner"
                value={workshopOwnerFilter}
                onChange={(e) => setWorkshopOwnerFilter(e.target.value)}
                options={[{ value: '', label: 'All owners' }, ...ownerOptions]}
              />
            </div>
            <Table
              columns={['Workshop', 'Owner', 'Plan', 'Users', 'Status', 'Actions']}
              rows={workshopRows}
            />
          </Card>
        </div>
      )}

      {tab === 'plans' && (
        <div className="space-y-4">
          <Card title="Plan catalogue">
            <Table
              columns={['Code', 'Name', 'Price/mo', 'Users', 'Vehicles', 'Workshops', 'Features', '']}
              rows={planList.map((p) => [
                p.code,
                p.name,
                p.priceMonthly,
                p.maxUsers,
                p.maxVehicles,
                p.maxLocations,
                (p.features ?? []).join(', ') || '—',
                <Button
                  key={`${p.code}-edit`}
                  size="sm"
                  variant="secondary"
                  type="button"
                  onClick={() => {
                    setEditingPlanCode(p.code)
                    setPlanFeatures(p.features?.length ? p.features : ['operations'])
                    setMsg(null)
                  }}
                >
                  Edit
                </Button>,
              ])}
            />
          </Card>

          <Card title={editingPlanCode ? `Edit plan — ${editingPlanCode}` : 'Create plan'}>
            <form
              key={editingPlanCode ?? 'new-plan'}
              className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                const form = e.currentTarget
                run.mutate(async () => {
                  await upsertPlan({
                    code: String(fd.get('code')).trim().toLowerCase(),
                    name: String(fd.get('name')),
                    description: String(fd.get('description') || ''),
                    priceMonthly: Number(fd.get('priceMonthly') || 0),
                    maxUsers: Number(fd.get('maxUsers') || 10),
                    maxVehicles: Number(fd.get('maxVehicles') || 200),
                    maxLocations: Number(fd.get('maxLocations') || 1),
                    features: planFeatures.includes('all') ? ['all'] : planFeatures,
                    isActive: fd.get('isActive') === 'true',
                  })
                  form.reset()
                  setEditingPlanCode(null)
                  setPlanFeatures(['operations', 'parts', 'reports'])
                  setMsg('Plan saved. Module access updates on the owner’s next request.')
                })
              }}
            >
              <Input
                name="code"
                label="Code"
                required
                defaultValue={editingPlanCode ?? ''}
                readOnly={Boolean(editingPlanCode)}
              />
              <Input
                name="name"
                label="Name"
                required
                defaultValue={planList.find((p) => p.code === editingPlanCode)?.name ?? ''}
              />
              <Input
                name="priceMonthly"
                label="Price / month"
                type="number"
                defaultValue={planList.find((p) => p.code === editingPlanCode)?.priceMonthly ?? 299}
              />
              <Input
                name="maxUsers"
                label="Max staff users"
                type="number"
                defaultValue={planList.find((p) => p.code === editingPlanCode)?.maxUsers ?? 10}
              />
              <Input
                name="maxVehicles"
                label="Max vehicles"
                type="number"
                defaultValue={planList.find((p) => p.code === editingPlanCode)?.maxVehicles ?? 200}
              />
              <Input
                name="maxLocations"
                label="Max workshops"
                type="number"
                defaultValue={planList.find((p) => p.code === editingPlanCode)?.maxLocations ?? 1}
              />
              <div className="sm:col-span-2 xl:col-span-3">
                <p className="mb-2 text-sm font-medium text-steel-800">Included modules</p>
                <div className="flex flex-wrap gap-3">
                  {PLAN_MODULES.map((mod) => (
                    <label key={mod.id} className="flex items-center gap-2 text-sm text-steel-700">
                      <input
                        type="checkbox"
                        checked={planFeatures.includes(mod.id)}
                        onChange={() => {
                          setPlanFeatures((current) => {
                            if (mod.id === 'all') return current.includes('all') ? [] : ['all']
                            const withoutAll = current.filter((f) => f !== 'all')
                            return withoutAll.includes(mod.id)
                              ? withoutAll.filter((f) => f !== mod.id)
                              : [...withoutAll, mod.id]
                          })
                        }}
                      />
                      {mod.label}
                    </label>
                  ))}
                </div>
              </div>
              <Select
                name="isActive"
                label="Active"
                defaultValue={
                  planList.find((p) => p.code === editingPlanCode)?.isActive === false
                    ? 'false'
                    : 'true'
                }
                options={[
                  { value: 'true', label: 'Yes' },
                  { value: 'false', label: 'No' },
                ]}
              />
              <Input
                name="description"
                label="Description"
                className="sm:col-span-2"
                defaultValue={planList.find((p) => p.code === editingPlanCode)?.description ?? ''}
              />
              <div className="flex items-end gap-2">
                <Button type="submit" disabled={run.isPending || !planFeatures.length}>
                  {editingPlanCode ? 'Update plan' : 'Save plan'}
                </Button>
                {editingPlanCode && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setEditingPlanCode(null)
                      setPlanFeatures(['operations', 'parts', 'reports'])
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </Card>
        </div>
      )}

      {tab === 'branding' && (
        <div className="space-y-4">
          <BrandingEditor
            title="Seller / platform brand"
            subtitle="Brand shown on the Super Panel and as the default seller branding."
            settings={platformBranding.data}
            busy={run.isPending}
            onSave={(patch) => run.mutate(() => updatePlatformBranding(patch))}
            onUpload={(file, slot) => run.mutate(() => uploadPlatformLogo(file, slot))}
            onClear={(slot) => run.mutate(() => clearPlatformLogo(slot))}
          />

          <Card title="Workshop owner whitelabel">
            <div className="mb-4 max-w-sm">
              <Select
                label="Owner brand to edit"
                value={brandingOwnerId}
                onChange={(e) => setBrandingOwnerId(e.target.value)}
                options={
                  ownerOptions.length
                    ? ownerOptions
                    : [{ value: '', label: 'No owners yet' }]
                }
              />
            </div>
            <p className="text-sm text-steel-500">
              Name, logo, login page and custom domain shown to this owner&apos;s staff and customers.
            </p>
          </Card>

          <BrandingEditor
            title="Owner brand"
            subtitle="This brand appears in the owner's Workshop Panel sidebar, login page, favicon and invoices."
            settings={ownerBranding.data}
            busy={run.isPending || !brandingOwnerId}
            onSave={(patch) =>
              run.mutate(() => updateOwnerBranding(brandingOwnerId, patch))
            }
            onUpload={(file, slot) =>
              run.mutate(() => uploadOwnerLogo(brandingOwnerId, file, slot))
            }
            onClear={(slot) =>
              run.mutate(() => clearOwnerLogo(brandingOwnerId, slot))
            }
          />
        </div>
      )}

      {tab === 'subscriptions' && (
        <Card title="Subscriptions & renewals">
          <Table
            columns={['Owner', 'Plan', 'State', 'Started', 'Ends', 'Last event', 'Actions']}
            rows={ownerList.map((owner) => [
              <div key={`${owner.id}-name`}>
                <p className="font-medium">{owner.companyName || owner.name}</p>
                <p className="text-xs text-steel-500">{owner.ownerEmail}</p>
              </div>,
              owner.planCode,
              <StateBadge key={`${owner.id}-state`} state={owner.subscriptionState} />,
              owner.subscriptionStartedAt
                ? new Date(owner.subscriptionStartedAt).toLocaleDateString()
                : '—',
              owner.subscriptionEndsAt
                ? new Date(owner.subscriptionEndsAt).toLocaleDateString()
                : '—',
              owner.lastEvent
                ? `${owner.lastEvent.action} · ${new Date(owner.lastEvent.createdAt).toLocaleDateString()}`
                : '—',
              <div key={`${owner.id}-actions`} className="flex flex-wrap gap-1">
                <Button
                  size="sm"
                  type="button"
                  disabled={run.isPending}
                  onClick={() =>
                    run.mutate(() =>
                      changeSubscription(owner.id, {
                        action: 'renew',
                        months: 12,
                        note: 'Renewed 12 months from Super Panel',
                      }),
                    )
                  }
                >
                  Renew 12m
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  disabled={run.isPending}
                  onClick={() => {
                    const months = Number(window.prompt('Renew for how many months?', '1') ?? '1')
                    if (!Number.isFinite(months) || months <= 0) return
                    run.mutate(() =>
                      changeSubscription(owner.id, {
                        action: 'renew',
                        months,
                        note: `Renewed ${months} month(s) from Super Panel`,
                      }),
                    )
                  }}
                >
                  Custom renew
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  type="button"
                  disabled={run.isPending}
                  onClick={() => {
                    const planCode = window.prompt(
                      `Change plan for ${owner.companyName}. Available: ${planList
                        .map((p) => `${p.code} (${(p.features ?? []).join('+') || 'no modules'})`)
                        .join(', ')}`,
                      owner.planCode,
                    )
                    if (!planCode || planCode === owner.planCode) return
                    const current = planList.find((p) => p.code === owner.planCode)
                    const next = planList.find((p) => p.code === planCode)
                    const action =
                      next && current && next.priceMonthly < current.priceMonthly
                        ? 'downgrade'
                        : 'upgrade'
                    run.mutate(() =>
                      changeSubscription(owner.id, {
                        action,
                        planCode,
                        note: `Plan ${action} to ${planCode}`,
                      }),
                    )
                  }}
                >
                  Change plan
                </Button>
                {owner.subscriptionState === 'suspended' ? (
                  <Button
                    size="sm"
                    type="button"
                    disabled={run.isPending}
                    onClick={() =>
                      run.mutate(() =>
                        changeSubscription(owner.id, {
                          action: 'reactivate',
                          note: 'Reactivated from Super Panel',
                        }),
                      )
                    }
                  >
                    Reactivate
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="danger"
                    type="button"
                    disabled={run.isPending}
                    onClick={() => {
                      const reason =
                        window.prompt('Reason for suspension?') ??
                        'Suspended from Super Panel'
                      run.mutate(() =>
                        changeSubscription(owner.id, {
                          action: 'suspend',
                          note: reason,
                        }),
                      )
                    }}
                  >
                    Suspend
                  </Button>
                )}
              </div>,
            ])}
          />
        </Card>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <Card title="Create platform user">
            <form
              className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                const form = e.currentTarget
                run.mutate(async () => {
                  await createPlatformUser({
                    name: String(fd.get('name')),
                    email: String(fd.get('email')),
                    password: String(fd.get('password')),
                  })
                  form.reset()
                  setMsg('Platform user created')
                })
              }}
            >
              <Input name="name" label="Name" required />
              <Input name="email" label="Email" type="email" required />
              <Input name="password" label="Temporary password" required />
              <div className="flex items-end">
                <Button type="submit" disabled={run.isPending}>
                  Create user
                </Button>
              </div>
            </form>
          </Card>

          <Card title="Platform users">
            <Table
              columns={['Name', 'Email', 'Role', 'Status', 'Created', 'Actions']}
              rows={userRows}
            />
          </Card>
        </div>
      )}

      {tab === 'audit' && (
        <Card title="Platform audit trail">
          <Table
            columns={['When', 'User', 'Action', 'Entity', 'Entity ID']}
            rows={((audit.data ?? []) as Array<{
              id: string
              action: string
              entity: string
              entityId?: string | null
              createdAt: string
              user?: { email: string } | null
            }>).map((row) => [
              new Date(row.createdAt).toLocaleString(),
              row.user?.email ?? '—',
              row.action,
              row.entity,
              row.entityId?.slice(0, 12) ?? '—',
            ])}
          />
        </Card>
      )}
    </div>
  )
}
