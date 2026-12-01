import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  brandingAssetUrl,
  getPublicBranding,
  type SystemBranding,
} from '@/shared/api/systemApi'
import { useAuthStore } from '@/shared/stores/authStore'
import { THEME, applyThemeVars, darkenHex } from '@/shared/theme/tokens'

function withCacheBust(url: string | null, version: number) {
  if (!url) return null
  return url.includes('?') ? `${url}&v=${version}` : `${url}?v=${version}`
}

const FALLBACK: SystemBranding = {
  appName: 'GarageOne',
  tagline: 'Smarter Garage Management',
  primaryColor: THEME.button,
  logoSidebarUrl: null,
  logoLoginUrl: null,
  faviconUrl: null,
  loginHeroUrl: null,
  sloganWorkshop: 'GarageOne Workshop App: Smarter Garage Management.',
  sloganCustomer:
    'GarageOne Customer App: Book . Track . Manage and explore offers.',
  maintenanceMode: false,
  maintenanceMessage: '',
  cacheVersion: 1,
  supportEmail: '',
  supportPhone: '',
}

export function useBranding() {
  const user = useAuthStore((s) => s.user)
  const urlTenant =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('tenant') ||
        new URLSearchParams(window.location.search).get('tenantId')
      : null
  const tenantId = user?.tenantId || urlTenant || undefined
  const domain =
    typeof window !== 'undefined' ? window.location.hostname : undefined

  const query = useQuery({
    queryKey: ['system', 'branding', tenantId ?? domain ?? 'public'],
    queryFn: () => getPublicBranding({ tenantId, domain }),
    staleTime: 60_000,
    retry: 1,
  })

  const data = query.data ?? FALLBACK
  const v = data.cacheVersion ?? 1
  const faviconSrc = withCacheBust(brandingAssetUrl(data.faviconUrl), v)
  const loginHeroSrc = withCacheBust(brandingAssetUrl(data.loginHeroUrl), v)

  const primaryColor = data.primaryColor || THEME.button

  useEffect(() => {
    document.title = `${data.appName || 'GarageOne'} Admin`
    const href = faviconSrc || '/favicon.svg'
    let link = document.querySelector<HTMLLinkElement>("link[rel='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = href
  }, [data.appName, faviconSrc])

  // Dynamic theme: System Settings → Primary accent color drives buttons.
  // Background / text / sidebar stay on the code palette for now.
  useEffect(() => {
    applyThemeVars(document.documentElement, {
      button: primaryColor,
      // Whitelabel: keep the sidebar a dark shade of the brand accent so
      // white navigation text always stays readable.
      sidebar: darkenHex(primaryColor, 0.58) || THEME.sidebar,
      bg: THEME.bg,
      text: THEME.text,
    })
  }, [primaryColor])

  return {
    ...query,
    branding: data,
    appName: data.appName || 'GarageOne',
    tagline: data.tagline || 'Smarter Garage Management',
    primaryColor,
    sloganWorkshop:
      data.sloganWorkshop ||
      'GarageOne Workshop App: Smarter Garage Management.',
    sloganCustomer:
      data.sloganCustomer ||
      'GarageOne Customer App: Book . Track . Manage and explore offers.',
    sidebarLogoSrc: withCacheBust(brandingAssetUrl(data.logoSidebarUrl), v),
    loginLogoSrc: withCacheBust(brandingAssetUrl(data.logoLoginUrl), v),
    faviconSrc,
    loginHeroSrc,
    tenantId: data.tenantId ?? tenantId ?? null,
    customDomain: data.customDomain ?? '',
  }
}
