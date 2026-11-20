import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  brandingAssetUrl,
  clearSystemCache,
  clearSystemLogo,
  getSystemSettings,
  testSystemMail,
  updateSystemSettings,
  uploadSystemLogo,
} from '@/shared/api/systemApi'
import { getApiErrorMessage } from '@/shared/api/http'
import { PageHeader } from '@/shared/components/ui/PageHeader'
import { Card } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Select } from '@/shared/components/ui/Select'
import { Textarea } from '@/shared/components/ui/Textarea'
import { Badge } from '@/shared/components/ui/Badge'

const TABS = [
  { id: 'branding', label: 'Branding' },
  { id: 'smtp', label: 'Email / SMTP' },
  { id: 'general', label: 'General' },
  { id: 'cache', label: 'Cache & ops' },
] as const

type TabId = (typeof TABS)[number]['id']

export function SystemSettingsPage() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<TabId>('branding')
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const sidebarInput = useRef<HTMLInputElement>(null)
  const loginInput = useRef<HTMLInputElement>(null)
  const faviconInput = useRef<HTMLInputElement>(null)
  const heroInput = useRef<HTMLInputElement>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['system', 'settings'],
    queryFn: getSystemSettings,
  })

  const [form, setForm] = useState({
    appName: '',
    tagline: '',
    primaryColor: '#3075D4',
    sloganWorkshop: '',
    supportEmail: '',
    supportPhone: '',
    companyAddress: '',
    timezone: 'Asia/Riyadh',
    defaultLanguage: 'en',
    currency: 'SAR',
    maintenanceMode: false,
    maintenanceMessage: '',
    allowRegistration: false,
    sessionTimeoutMin: 480,
    mailMailer: 'smtp',
    mailHost: '',
    mailPort: 587,
    mailUsername: '',
    mailPassword: '',
    mailEncryption: 'tls',
    mailFromAddress: '',
    mailFromName: 'GarageOne',
  })

  useEffect(() => {
    if (!data) return
    setForm({
      appName: data.appName,
      tagline: data.tagline,
      primaryColor: data.primaryColor,
      sloganWorkshop: data.sloganWorkshop || '',
      supportEmail: data.supportEmail,
      supportPhone: data.supportPhone,
      companyAddress: data.companyAddress,
      timezone: data.timezone || 'Asia/Riyadh',
      defaultLanguage: data.defaultLanguage || 'en',
      currency: data.currency || 'SAR',
      maintenanceMode: data.maintenanceMode,
      maintenanceMessage: data.maintenanceMessage,
      allowRegistration: data.allowRegistration,
      sessionTimeoutMin: data.sessionTimeoutMin,
      mailMailer: data.mailMailer,
      mailHost: data.mailHost,
      mailPort: data.mailPort,
      mailUsername: data.mailUsername,
      mailPassword: '',
      mailEncryption: data.mailEncryption,
      mailFromAddress: data.mailFromAddress,
      mailFromName: data.mailFromName,
    })
  }, [data])

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const saveMut = useMutation({
    mutationFn: () =>
      updateSystemSettings({
        ...form,
        mailPort: Number(form.mailPort),
        sessionTimeoutMin: Number(form.sessionTimeoutMin),
        // omit blank password so existing secret is kept
        mailPassword: form.mailPassword.trim() || undefined,
      }),
    onSuccess: () => {
      setErr(null)
      setMsg('Settings saved')
      void qc.invalidateQueries({ queryKey: ['system'] })
    },
    onError: (e) => setErr(getApiErrorMessage(e)),
  })

  const logoMut = useMutation({
    mutationFn: ({
      file,
      slot,
    }: {
      file: File
      slot: 'sidebar' | 'login' | 'both' | 'favicon' | 'hero'
    }) => uploadSystemLogo(file, slot),
    onSuccess: (_data, vars) => {
      setMsg(
        vars.slot === 'favicon'
          ? 'Favicon updated'
          : vars.slot === 'hero'
            ? 'Login image updated'
            : 'Logo updated',
      )
      void qc.invalidateQueries({ queryKey: ['system'] })
    },
    onError: (e) => setErr(getApiErrorMessage(e)),
  })

  const clearLogoMut = useMutation({
    mutationFn: (slot: 'sidebar' | 'login' | 'both' | 'favicon' | 'hero') =>
      clearSystemLogo(slot),
    onSuccess: (_data, slot) => {
      setMsg(
        slot === 'favicon'
          ? 'Favicon cleared'
          : slot === 'hero'
            ? 'Login image cleared (default restored)'
            : 'Logo cleared',
      )
      void qc.invalidateQueries({ queryKey: ['system'] })
    },
    onError: (e) => setErr(getApiErrorMessage(e)),
  })

  const testMailMut = useMutation({
    mutationFn: () => testSystemMail(form.supportEmail || form.mailFromAddress || undefined),
    onSuccess: (res) => {
      setErr(null)
      setMsg(res.message)
    },
    onError: (e) => setErr(getApiErrorMessage(e)),
  })

  const cacheMut = useMutation({
    mutationFn: clearSystemCache,
    onSuccess: async (res) => {
      // Clear React Query cache but keep the user logged in
      await qc.resetQueries()
      setMsg(`${res.message} (v${res.cacheVersion})`)
      void qc.invalidateQueries({ queryKey: ['system'] })
    },
    onError: (e) => setErr(getApiErrorMessage(e)),
  })

  if (isLoading) return <p className="text-sm text-steel-500">Loading system settings…</p>
  if (error || !data) {
    return (
      <p className="text-sm text-danger-500">
        {getApiErrorMessage(error, 'Failed to load settings')}
      </p>
    )
  }

  const sidebarPreview = data.logoSidebarUrl
    ? `${brandingAssetUrl(data.logoSidebarUrl)}?v=${data.cacheVersion}`
    : null
  const loginPreview = data.logoLoginUrl
    ? `${brandingAssetUrl(data.logoLoginUrl)}?v=${data.cacheVersion}`
    : null
  const faviconPreview = data.faviconUrl
    ? `${brandingAssetUrl(data.faviconUrl)}?v=${data.cacheVersion}`
    : null
  const heroPreview = data.loginHeroUrl
    ? `${brandingAssetUrl(data.loginHeroUrl)}?v=${data.cacheVersion}`
    : '/login-hero.jpg'

  return (
    <div>
      <PageHeader
        title="System settings"
        subtitle="Control branding, SMTP email, maintenance mode, and cache."
        actions={
          <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            {saveMut.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        }
      />

      {msg && <p className="mb-3 text-sm text-green-700">{msg}</p>}
      {err && <p className="mb-3 text-sm text-danger-500">{err}</p>}

      <div className="mb-4 flex flex-wrap gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3 py-1.5 text-sm ${
              tab === t.id
                ? 'bg-steel-800 text-white'
                : 'border border-steel-200 bg-white text-steel-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'branding' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Identity">
            <div className="grid gap-3">
              <Input
                label="App name"
                value={form.appName}
                onChange={(e) => set('appName', e.target.value)}
              />
              <Input
                label="Tagline"
                value={form.tagline}
                onChange={(e) => set('tagline', e.target.value)}
              />
              <Input
                label="Primary accent color"
                type="color"
                value={form.primaryColor}
                onChange={(e) => set('primaryColor', e.target.value)}
              />
              <Textarea
                label="Login slogan"
                value={form.sloganWorkshop}
                onChange={(e) => set('sloganWorkshop', e.target.value)}
              />
            </div>
          </Card>

          <Card title="Logos">
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-sm font-medium text-steel-800">Sidebar logo</p>
                {sidebarPreview ? (
                  <img
                    src={sidebarPreview}
                    alt="Sidebar logo"
                    className="mb-2 h-12 w-auto rounded bg-steel-950 object-contain p-2"
                  />
                ) : (
                  <p className="mb-2 text-xs text-steel-500">No sidebar logo set</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    onClick={() => sidebarInput.current?.click()}
                  >
                    Upload sidebar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    type="button"
                    disabled={!data.hasLogoSidebar}
                    onClick={() => clearLogoMut.mutate('sidebar')}
                  >
                    Clear
                  </Button>
                </div>
                <input
                  ref={sidebarInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) logoMut.mutate({ file, slot: 'sidebar' })
                    e.target.value = ''
                  }}
                />
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-steel-800">Login page logo</p>
                {loginPreview ? (
                  <img
                    src={loginPreview}
                    alt="Login logo"
                    className="mb-2 h-14 w-auto rounded bg-steel-950 object-contain p-2"
                  />
                ) : (
                  <p className="mb-2 text-xs text-steel-500">No login logo set</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    onClick={() => loginInput.current?.click()}
                  >
                    Upload login
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    type="button"
                    disabled={!data.hasLogoLogin}
                    onClick={() => clearLogoMut.mutate('login')}
                  >
                    Clear
                  </Button>
                </div>
                <input
                  ref={loginInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    // If user clicked "both" style — we upload to login; provide explicit both via holding shift? Simpler: second button uploads both
                    if (file) logoMut.mutate({ file, slot: 'login' })
                    e.target.value = ''
                  }}
                />
                <p className="mt-2 text-xs text-steel-500">
                  PNG/JPG/WebP/GIF · max 2MB · served publicly for login branding only.
                </p>
                <Button
                  className="mt-2"
                  size="sm"
                  variant="secondary"
                  type="button"
                  onClick={() => {
                    const input = document.createElement('input')
                    input.type = 'file'
                    input.accept = 'image/png,image/jpeg,image/webp,image/gif'
                    input.onchange = () => {
                      const file = input.files?.[0]
                      if (file) logoMut.mutate({ file, slot: 'both' })
                    }
                    input.click()
                  }}
                >
                  Upload one logo for sidebar + login
                </Button>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-steel-800">Favicon (browser tab)</p>
                {faviconPreview ? (
                  <img
                    src={faviconPreview}
                    alt="Favicon"
                    className="mb-2 h-10 w-10 rounded bg-steel-100 object-contain p-1"
                  />
                ) : (
                  <p className="mb-2 text-xs text-steel-500">Using default GarageOne favicon</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    onClick={() => faviconInput.current?.click()}
                  >
                    Upload favicon
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    type="button"
                    disabled={!data.hasFavicon}
                    onClick={() => clearLogoMut.mutate('favicon')}
                  >
                    Clear
                  </Button>
                </div>
                <input
                  ref={faviconInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) logoMut.mutate({ file, slot: 'favicon' })
                    e.target.value = ''
                  }}
                />
                <p className="mt-2 text-xs text-steel-500">
                  Square PNG/WebP works best · 32×32 or 64×64 recommended.
                </p>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-steel-800">
                  Login page image (half screen)
                </p>
                <img
                  src={heroPreview}
                  alt="Login hero"
                  className="mb-2 h-28 w-full rounded-md object-cover bg-steel-100"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    onClick={() => heroInput.current?.click()}
                  >
                    Upload login image
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    type="button"
                    disabled={!data.hasLoginHero}
                    onClick={() => clearLogoMut.mutate('hero')}
                  >
                    Reset to default
                  </Button>
                </div>
                <input
                  ref={heroInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) logoMut.mutate({ file, slot: 'hero' })
                    e.target.value = ''
                  }}
                />
                <p className="mt-2 text-xs text-steel-500">
                  Wide photo recommended · JPG/PNG/WebP · max 5MB.
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === 'smtp' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="SMTP configuration">
            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label="Mailer"
                value={form.mailMailer}
                onChange={(e) => set('mailMailer', e.target.value)}
                options={[
                  { value: 'smtp', label: 'SMTP' },
                  { value: 'log', label: 'Log only (dev)' },
                ]}
              />
              <Select
                label="Encryption"
                value={form.mailEncryption}
                onChange={(e) => set('mailEncryption', e.target.value)}
                options={[
                  { value: 'tls', label: 'TLS (STARTTLS)' },
                  { value: 'ssl', label: 'SSL' },
                  { value: 'none', label: 'None' },
                ]}
              />
              <Input
                label="MAIL_HOST"
                value={form.mailHost}
                onChange={(e) => set('mailHost', e.target.value)}
                placeholder="smtp-relay.brevo.com"
              />
              <Input
                label="MAIL_PORT"
                type="number"
                value={form.mailPort}
                onChange={(e) => set('mailPort', Number(e.target.value))}
              />
              <Input
                label="MAIL_USERNAME"
                value={form.mailUsername}
                onChange={(e) => set('mailUsername', e.target.value)}
                autoComplete="off"
              />
              <Input
                label="MAIL_PASSWORD"
                type="password"
                value={form.mailPassword}
                onChange={(e) => set('mailPassword', e.target.value)}
                placeholder={
                  data.mailPasswordSet
                    ? '•••••••• (leave blank to keep)'
                    : 'SMTP password / API key'
                }
                autoComplete="new-password"
              />
              <Input
                label="MAIL_FROM_ADDRESS"
                value={form.mailFromAddress}
                onChange={(e) => set('mailFromAddress', e.target.value)}
                placeholder="noreply@yourdomain.com"
              />
              <Input
                label="MAIL_FROM_NAME"
                value={form.mailFromName}
                onChange={(e) => set('mailFromName', e.target.value)}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={testMailMut.isPending || saveMut.isPending}
                onClick={() => {
                  // Save first so test uses latest values (except password if blank keeps old)
                  saveMut.mutate(undefined as never, {
                    onSuccess: () => testMailMut.mutate(),
                  })
                }}
              >
                {testMailMut.isPending ? 'Sending…' : 'Save & send test email'}
              </Button>
              {data.mailPasswordSet && (
                <Badge tone="green">Password saved</Badge>
              )}
            </div>
            <p className="mt-3 text-xs text-steel-500">
              Password is stored server-side and never shown again. Paste a new value only when
              rotating credentials.
            </p>
          </Card>
          <Card title="Tips">
            <ul className="list-disc space-y-2 pl-5 text-sm text-steel-700">
              <li>Brevo / Sendinblue typically uses port 587 + TLS.</li>
              <li>From address must be an authorized sender in your SMTP provider.</li>
              <li>Test email goes to support email, or from address if support is empty.</li>
              <li>If you pasted SMTP secrets in chat, rotate them in the provider dashboard.</li>
            </ul>
          </Card>
        </div>
      )}

      {tab === 'general' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Locale & contact">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Support email"
                value={form.supportEmail}
                onChange={(e) => set('supportEmail', e.target.value)}
              />
              <Input
                label="Support phone"
                value={form.supportPhone}
                onChange={(e) => set('supportPhone', e.target.value)}
              />
              <Input
                label="Timezone"
                value={form.timezone}
                onChange={(e) => set('timezone', e.target.value)}
              />
              <Input
                label="Currency"
                value={form.currency}
                onChange={(e) => set('currency', e.target.value)}
              />
              <Select
                label="Default language"
                value={form.defaultLanguage}
                onChange={(e) => set('defaultLanguage', e.target.value)}
                options={[
                  { value: 'en', label: 'English' },
                  { value: 'ar', label: 'Arabic' },
                ]}
              />
              <Input
                label="Session timeout (minutes)"
                type="number"
                value={form.sessionTimeoutMin}
                onChange={(e) => set('sessionTimeoutMin', Number(e.target.value))}
              />
              <div className="sm:col-span-2">
                <Textarea
                  label="Company address"
                  value={form.companyAddress}
                  onChange={(e) => set('companyAddress', e.target.value)}
                />
              </div>
            </div>
          </Card>
          <Card title="Access & maintenance">
            <label className="mb-3 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.maintenanceMode}
                onChange={(e) => set('maintenanceMode', e.target.checked)}
              />
              Maintenance mode
            </label>
            <Textarea
              label="Maintenance message"
              value={form.maintenanceMessage}
              onChange={(e) => set('maintenanceMessage', e.target.value)}
            />
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.allowRegistration}
                onChange={(e) => set('allowRegistration', e.target.checked)}
              />
              Allow public self-registration (off by default)
            </label>
            {form.maintenanceMode && (
              <p className="mt-3 text-sm text-amber-700">
                Maintenance mode is ON — show banner to users on next refresh.
              </p>
            )}
          </Card>
        </div>
      )}

      {tab === 'cache' && (
        <Card title="Clear cache">
          <p className="mb-3 text-sm text-steel-600">
            Bumps server cache version and clears this browser&apos;s React Query cache. Use after
            branding/SMTP changes if the UI looks stale.
          </p>
          <p className="mb-4 text-xs text-steel-500">
            Current cache version: <strong>{data.cacheVersion}</strong>
          </p>
          <Button
            variant="danger"
            disabled={cacheMut.isPending}
            onClick={() => {
              if (confirm('Clear system + browser caches now?')) cacheMut.mutate()
            }}
          >
            {cacheMut.isPending ? 'Clearing…' : 'Clear cache'}
          </Button>
        </Card>
      )}
    </div>
  )
}
