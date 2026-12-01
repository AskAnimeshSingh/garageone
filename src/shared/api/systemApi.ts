import { API_BASE_URL, http, unwrap } from '@/shared/api/http'

export type SystemBranding = {
  appName: string
  tagline: string
  primaryColor: string
  logoSidebarUrl: string | null
  logoLoginUrl: string | null
  faviconUrl: string | null
  loginHeroUrl: string | null
  sloganWorkshop: string
  sloganCustomer: string
  maintenanceMode: boolean
  maintenanceMessage: string
  cacheVersion: number
  supportEmail: string
  supportPhone: string
  defaultLanguage?: string
  currency?: string
  timezone?: string
  tenantId?: string | null
  customDomain?: string
  companyName?: string
}

export type SystemSettings = SystemBranding & {
  id: string
  tenantId: string
  customDomain?: string
  companyName?: string
  hasLogoSidebar: boolean
  hasLogoLogin: boolean
  hasFavicon: boolean
  hasLoginHero: boolean
  companyAddress: string
  allowRegistration: boolean
  sessionTimeoutMin: number
  mailMailer: string
  mailHost: string
  mailPort: number
  mailUsername: string
  mailPasswordSet: boolean
  mailPasswordMasked: string
  mailEncryption: string
  mailFromAddress: string
  mailFromName: string
  updatedAt: string
}

export type BrandingSlot = 'sidebar' | 'login' | 'both' | 'favicon' | 'hero'

export function brandingAssetUrl(path: string | null | undefined) {
  if (!path) return null
  if (path.startsWith('http')) return path
  const base = API_BASE_URL.replace(/\/$/, '')
  // cache-bust via query when needed by caller
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}

export async function getPublicBranding(opts?: {
  tenantId?: string
  domain?: string
}) {
  return unwrap(
    http.get<SystemBranding>('/system/branding', {
      params: {
        ...(opts?.tenantId ? { tenantId: opts.tenantId } : {}),
        ...(opts?.domain ? { domain: opts.domain } : {}),
      },
    }),
  )
}

export async function getSystemSettings() {
  return unwrap(http.get<SystemSettings>('/system/settings'))
}

export async function updateSystemSettings(
  patch: Partial<{
    appName: string
    tagline: string
    primaryColor: string
    sloganWorkshop: string
    sloganCustomer: string
    supportEmail: string
    supportPhone: string
    companyAddress: string
    timezone: string
    defaultLanguage: string
    currency: string
    maintenanceMode: boolean
    maintenanceMessage: string
    allowRegistration: boolean
    sessionTimeoutMin: number
    mailMailer: string
    mailHost: string
    mailPort: number
    mailUsername: string
    mailPassword: string
    mailEncryption: string
    mailFromAddress: string
    mailFromName: string
  }>,
) {
  return unwrap(http.patch<SystemSettings>('/system/settings', patch))
}

export async function uploadSystemLogo(
  file: File,
  slot: BrandingSlot = 'both',
) {
  const form = new FormData()
  form.append('file', file)
  return unwrap(
    http.post<SystemSettings>('/system/logo', form, {
      params: { slot },
      transformRequest: [
        (data, headers) => {
          if (data instanceof FormData && headers) {
            delete (headers as Record<string, unknown>)['Content-Type']
          }
          return data
        },
      ],
    }),
  )
}

export async function clearSystemLogo(slot: BrandingSlot = 'both') {
  return unwrap(http.delete<SystemSettings>('/system/logo', { params: { slot } }))
}

export async function testSystemMail(to?: string) {
  return unwrap(
    http.post<{ ok: boolean; to: string; message: string; messageId?: string }>(
      '/system/mail/test',
      { to },
    ),
  )
}

export async function clearSystemCache() {
  return unwrap(
    http.post<{
      ok: boolean
      cacheVersion: number
      clearedAt: string
      message: string
    }>('/system/cache/clear'),
  )
}

async function uploadLogoTo(
  url: string,
  file: File,
  slot: BrandingSlot = 'both',
) {
  const form = new FormData()
  form.append('file', file)
  return unwrap(
    http.post<SystemSettings>(url, form, {
      params: { slot },
      transformRequest: [
        (data, headers) => {
          if (data instanceof FormData && headers) {
            delete (headers as Record<string, unknown>)['Content-Type']
          }
          return data
        },
      ],
    }),
  )
}

export async function getOwnerBranding(ownerId: string) {
  return unwrap(http.get<SystemSettings>(`/platform/owners/${ownerId}/branding`))
}

export async function updateOwnerBranding(
  ownerId: string,
  patch: Partial<SystemSettings> & { customDomain?: string },
) {
  return unwrap(
    http.patch<SystemSettings>(`/platform/owners/${ownerId}/branding`, patch),
  )
}

export async function uploadOwnerLogo(
  ownerId: string,
  file: File,
  slot: BrandingSlot = 'both',
) {
  return uploadLogoTo(`/platform/owners/${ownerId}/branding/logo`, file, slot)
}

export async function clearOwnerLogo(ownerId: string, slot: BrandingSlot = 'both') {
  return unwrap(
    http.delete<SystemSettings>(`/platform/owners/${ownerId}/branding/logo`, {
      params: { slot },
    }),
  )
}

export async function getPlatformBranding() {
  return unwrap(http.get<SystemSettings>('/platform/branding'))
}

export async function updatePlatformBranding(
  patch: Partial<SystemSettings> & { customDomain?: string },
) {
  return unwrap(http.patch<SystemSettings>('/platform/branding', patch))
}

export async function uploadPlatformLogo(
  file: File,
  slot: BrandingSlot = 'both',
) {
  return uploadLogoTo('/platform/branding/logo', file, slot)
}

export async function clearPlatformLogo(slot: BrandingSlot = 'both') {
  return unwrap(
    http.delete<SystemSettings>('/platform/branding/logo', { params: { slot } }),
  )
}
