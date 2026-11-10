import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  brandingAssetUrl,
  getPublicBranding,
  type SystemBranding,
} from '@/shared/api/systemApi'

const FALLBACK: SystemBranding = {
  appName: 'GarageOne',
  tagline: 'Smarter Garage Management',
  primaryColor: '#f59e0b',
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
  const query = useQuery({
    queryKey: ['system', 'branding'],
    queryFn: getPublicBranding,
    staleTime: 60_000,
    retry: 1,
  })

  const data = query.data ?? FALLBACK
  const v = data.cacheVersion ?? 1
  const faviconSrc = brandingAssetUrl(data.faviconUrl)
    ? `${brandingAssetUrl(data.faviconUrl)}?v=${v}`
    : null
  const loginHeroSrc = brandingAssetUrl(data.loginHeroUrl)
    ? `${brandingAssetUrl(data.loginHeroUrl)}?v=${v}`
    : null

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

  return {
    ...query,
    branding: data,
    appName: data.appName || 'GarageOne',
    tagline: data.tagline || 'Smarter Garage Management',
    primaryColor: data.primaryColor || '#f59e0b',
    sloganWorkshop:
      data.sloganWorkshop ||
      'GarageOne Workshop App: Smarter Garage Management.',
    sloganCustomer:
      data.sloganCustomer ||
      'GarageOne Customer App: Book . Track . Manage and explore offers.',
    sidebarLogoSrc: brandingAssetUrl(data.logoSidebarUrl)
      ? `${brandingAssetUrl(data.logoSidebarUrl)}?v=${v}`
      : null,
    loginLogoSrc: brandingAssetUrl(data.logoLoginUrl)
      ? `${brandingAssetUrl(data.logoLoginUrl)}?v=${v}`
      : null,
    faviconSrc,
    loginHeroSrc,
  }
}
