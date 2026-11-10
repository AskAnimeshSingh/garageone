import { UserRole } from '@prisma/client';

/** Fine-grained permissions used by API guards and Admin UI. */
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
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL: Permission[] = [...PERMISSIONS];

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
];

/**
 * System Super Admin = multi-branch owner.
 * Can CREATE only: branches + branch admins (GARAGE_OWNER).
 * Can VIEW workshop data across modules (read-only).
 *
 * Workshop Admin (GARAGE_OWNER) = day-to-day branch operations.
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
];

const WORKSHOP_ADMIN_PERMS: Permission[] = ALL.filter(
  (p) =>
    p !== 'platform:admin' &&
    p !== 'catalog:manage' &&
    p !== 'integrations:manage' &&
    p !== 'notifications:manage' &&
    p !== 'privacy:manage',
);

/** Role → permissions matrix (proposal: RBAC + multi-location owner vs workshop ops). */
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  SUPER_ADMIN: SUPER_ADMIN_PERMS,
  GARAGE_OWNER: WORKSHOP_ADMIN_PERMS,
  SERVICE_ADVISOR: OPERATIONS_CORE,
  CONTROLLER: [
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
  PARTS_MANAGER: [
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
  ACCOUNTANT: [
    'dashboard:view',
    'customers:read',
    'repair_orders:read',
    'accounting:read',
    'accounting:write',
    'settings:security',
  ],
  HR_ADMIN: [
    'dashboard:view',
    'hr:read',
    'hr:write',
    'users:read',
    'settings:security',
  ],
  /** Permissions come from Role.permissions when roleId is set */
  CUSTOM: [],
};

export function permissionsForRole(role: UserRole): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

/** Resolve effective permissions: custom Role row wins over enum matrix. */
export function resolvePermissions(
  role: UserRole,
  rolePermissions?: string[] | null,
): Permission[] {
  if (rolePermissions && rolePermissions.length > 0) {
    const allowed = new Set<string>(PERMISSIONS);
    return rolePermissions.filter((p) => allowed.has(p)) as Permission[];
  }
  return permissionsForRole(role);
}

export function roleHasPermission(role: UserRole, permission: Permission): boolean {
  return permissionsForRole(role).includes(permission);
}

export function hasAnyPermission(
  owned: Permission[],
  required: Permission[],
): boolean {
  if (required.length === 0) return true;
  const set = new Set(owned);
  return required.some((p) => set.has(p));
}

export function hasAllPermissions(
  owned: Permission[],
  required: Permission[],
): boolean {
  if (required.length === 0) return true;
  const set = new Set(owned);
  return required.every((p) => set.has(p));
}

export function roleHasAnyPermission(
  role: UserRole,
  required: Permission[],
): boolean {
  return hasAnyPermission(permissionsForRole(role), required);
}

export function roleHasAllPermissions(
  role: UserRole,
  required: Permission[],
): boolean {
  return hasAllPermissions(permissionsForRole(role), required);
}
