import type { AuthUser } from '@/shared/types'

export function userHasSystemRoleKey(
  user: Pick<AuthUser, 'role' | 'assignedRoleKeys'> | null | undefined,
  enumKey: 'TECHNICIAN' | 'QC_TESTER',
): boolean {
  if (!user) return false
  const apiRole = enumKey === 'TECHNICIAN' ? 'technician' : 'qc_tester'
  if (user.role === apiRole) return true
  return Boolean(user.assignedRoleKeys?.includes(enumKey))
}

export function userCanOpenTechnicianPortal(
  user: Pick<AuthUser, 'role' | 'assignedRoleKeys'> | null | undefined,
) {
  return userHasSystemRoleKey(user, 'TECHNICIAN')
}

export function userCanOpenQcPortal(
  user: Pick<AuthUser, 'role' | 'assignedRoleKeys'> | null | undefined,
) {
  return userHasSystemRoleKey(user, 'QC_TESTER')
}