import type { AuthUser } from '@/shared/types'

/**
 * PRD header "Authorized Branch Selection" is Owner-only.
 * Workshop in-charge / branch admin (garage_owner) sees a fixed Current Garage / Branch Name.
 */
export function userCanSwitchWorkshops(user: AuthUser | null | undefined): boolean {
  if (!user) return false
  return user.role === 'super_admin'
}
