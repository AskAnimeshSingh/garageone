import type { AuthUser } from '@/shared/types'

/** Seller staff using the Super Panel. */
export function isPlatformAdmin(user: AuthUser | null | undefined): boolean {
  if (!user) return false
  return user.role === 'platform_admin' || user.portal === 'platform'
}

/** Default landing route for the signed-in product. */
export function homePathForUser(user: AuthUser | null | undefined): string {
  return isPlatformAdmin(user) ? '/platform' : '/'
}

/** Plan feature visibility for workshop modules. */
export function planAllowsModule(
  planFeatures: string[] | undefined,
  moduleId: string,
): boolean {
  const features = planFeatures ?? []
  if (!features.length) return true
  if (features.includes('all')) return true
  const map: Record<string, string | null> = {
    overview: null,
    system: null,
    operations: 'operations',
    parts: 'parts',
    accounting: 'accounting',
    hr: 'hr',
    crm: 'crm',
  }
  const feature = map[moduleId]
  if (!feature) return true
  return features.includes(feature)
}
