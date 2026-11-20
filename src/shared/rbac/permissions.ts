import type { UserRole } from '@/shared/types'

export const PERMISSIONS = [
  'dashboard:view',
  'customers:read',
  'customers:write',
  'vehicles:read',
  'vehicles:write',
  'bookings:read',
  'bookings:write',
  'repair_orders:read',
  'repair_orders:write',
  'estimations:read',
  'estimations:write',
  'inspections:read',
  'inspections:write',
  'technicians:read',
  'technicians:write',
  'parts:read',
  'parts:write',
  'suppliers:read',
  'suppliers:write',
  'purchase_orders:read',
  'purchase_orders:write',
  'accounting:read',
  'accounting:write',
  'hr:read',
  'hr:write',
  'crm:read',
  'crm:write',
  'users:read',
  'users:write',
  'settings:security',
  'platform:admin',
  'catalog:manage',
  'integrations:manage',
  'notifications:manage',
  'privacy:manage',
] as const

export type Permission = (typeof PERMISSIONS)[number]

const ALL: Permission[] = [...PERMISSIONS]

const OPERATIONS_CORE: Permission[] = [
  'dashboard:view',
  'customers:read',
  'customers:write',
  'vehicles:read',
  'vehicles:write',
  'bookings:read',
  'bookings:write',
  'repair_orders:read',
  'repair_orders:write',
  'estimations:read',
  'estimations:write',
  'inspections:read',
  'inspections:write',
  'technicians:read',
  'parts:read',
  'settings:security',
]

/**
 * System Super Admin = multi-branch owner.
 * CREATE only: workshops + workshop admins. VIEW: all workshop data (read-only).
 * Must stay in sync with api/src/common/rbac/permissions.ts
 */
const SUPER_ADMIN_PERMS: Permission[] = [
  'dashboard:view',
  'customers:read',
  'vehicles:read',
  'bookings:read',
  'repair_orders:read',
  'estimations:read',
  'inspections:read',
  'technicians:read',
  'parts:read',
  'suppliers:read',
  'purchase_orders:read',
  'accounting:read',
  'hr:read',
  'crm:read',
  'users:read',
  'users:write',
  'settings:security',
  'platform:admin',
]

const WORKSHOP_ADMIN_PERMS: Permission[] = ALL.filter(
  (p) =>
    p !== 'platform:admin' &&
    p !== 'catalog:manage' &&
    p !== 'integrations:manage' &&
    p !== 'notifications:manage' &&
    p !== 'privacy:manage',
)

const RECEPTIONIST_PERMS: Permission[] = [
  'dashboard:view',
  'customers:read',
  'customers:write',
  'vehicles:read',
  'vehicles:write',
  'bookings:read',
  'bookings:write',
  'repair_orders:read',
  'settings:security',
]

const CRM_EXECUTIVE_PERMS: Permission[] = [
  'dashboard:view',
  'customers:read',
  'customers:write',
  'crm:read',
  'crm:write',
  'settings:security',
]

const PARTS_ADVISOR_PERMS: Permission[] = [
  'dashboard:view',
  'customers:read',
  'vehicles:read',
  'repair_orders:read',
  'parts:read',
  'parts:write',
  'settings:security',
]

const PARTS_COUNTER_PERMS: Permission[] = [
  'dashboard:view',
  'customers:read',
  'customers:write',
  'vehicles:read',
  'parts:read',
  'parts:write',
  'settings:security',
]

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  super_admin: SUPER_ADMIN_PERMS,
  garage_owner: WORKSHOP_ADMIN_PERMS,
  service_advisor: OPERATIONS_CORE,
  controller: [
    'dashboard:view',
    'customers:read',
    'vehicles:read',
    'bookings:read',
    'repair_orders:read',
    'repair_orders:write',
    'inspections:read',
    'inspections:write',
    'technicians:read',
    'technicians:write',
    'parts:read',
    'settings:security',
  ],
  receptionist: RECEPTIONIST_PERMS,
  crm_executive: CRM_EXECUTIVE_PERMS,
  parts_manager: [
    'dashboard:view',
    'customers:read',
    'vehicles:read',
    'repair_orders:read',
    'parts:read',
    'parts:write',
    'suppliers:read',
    'suppliers:write',
    'purchase_orders:read',
    'purchase_orders:write',
    'settings:security',
  ],
  parts_advisor: PARTS_ADVISOR_PERMS,
  parts_counter: PARTS_COUNTER_PERMS,
  accountant: [
    'dashboard:view',
    'customers:read',
    'repair_orders:read',
    'accounting:read',
    'accounting:write',
    'settings:security',
  ],
  hr_admin: [
    'dashboard:view',
    'hr:read',
    'hr:write',
    'users:read',
    'settings:security',
  ],
  technician: [
    'dashboard:view',
    'repair_orders:read',
    'repair_orders:write',
    'technicians:read',
    'settings:security',
  ],
  qc_tester: [
    'dashboard:view',
    'repair_orders:read',
    'repair_orders:write',
    'inspections:read',
    'inspections:write',
    'settings:security',
  ],
  custom: [],
}

export function permissionsForRole(role: UserRole): Permission[] {
  return ROLE_PERMISSIONS[role] ?? []
}

export function hasPermission(
  permissions: Permission[] | undefined,
  permission: Permission,
): boolean {
  return Boolean(permissions?.includes(permission))
}

export function hasAnyPermission(
  permissions: Permission[] | undefined,
  required: Permission[],
): boolean {
  if (!required.length) return true
  const set = new Set(permissions ?? [])
  return required.some((p) => set.has(p))
}
