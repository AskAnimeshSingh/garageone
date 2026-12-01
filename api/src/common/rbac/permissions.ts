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
 * Platform Seller staff (PLATFORM_ADMIN) = Super Panel only.
 * Manages owners, workshops, plans, subscriptions and platform users.
 * Never gets workshop operational permissions.
 */
const PLATFORM_ADMIN_PERMS: Permission[] = ['platform:admin'];

/**
 * Owner (SUPER_ADMIN) = PRD "Workshop Owner" (paying customer).
 * Full day-to-day operations for all workshops in the owner account,
 * including Authorized Branch Selection. No Super Panel access.
 *
 * Workshop in-charge (GARAGE_OWNER) = PRD branch admin.
 * Full day-to-day ops on the assigned workshop only (no branch switcher).
 */
const WORKSHOP_ADMIN_PERMS: Permission[] = ALL.filter(
  (p) =>
    p !== 'platform:admin' &&
    p !== 'catalog:manage' &&
    p !== 'integrations:manage' &&
    p !== 'notifications:manage' &&
    p !== 'privacy:manage',
);

const SUPER_ADMIN_PERMS: Permission[] = [...WORKSHOP_ADMIN_PERMS];

/** Role → permissions matrix (proposal: RBAC + multi-location owner vs workshop ops). */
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
];

const CRM_EXECUTIVE_PERMS: Permission[] = [
  'dashboard:view',
  'customers:read',
  'customers:write',
  'crm:read',
  'crm:write',
  'settings:security',
];

const PARTS_ADVISOR_PERMS: Permission[] = [
  'dashboard:view',
  'customers:read',
  'vehicles:read',
  'repair_orders:read',
  'parts:read',
  'parts:write',
  'settings:security',
];

const PARTS_COUNTER_PERMS: Permission[] = [
  'dashboard:view',
  'customers:read',
  'customers:write',
  'vehicles:read',
  'parts:read',
  'parts:write',
  'settings:security',
];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  PLATFORM_ADMIN: PLATFORM_ADMIN_PERMS,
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
  RECEPTIONIST: RECEPTIONIST_PERMS,
  CRM_EXECUTIVE: CRM_EXECUTIVE_PERMS,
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
  PARTS_ADVISOR: PARTS_ADVISOR_PERMS,
  PARTS_COUNTER: PARTS_COUNTER_PERMS,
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
  TECHNICIAN: [
    'dashboard:view',
    'repair_orders:read',
    'repair_orders:write',
    'technicians:read',
    'settings:security',
  ],
  QC_TESTER: [
    'dashboard:view',
    'repair_orders:read',
    'repair_orders:write',
    'inspections:read',
    'inspections:write',
    'settings:security',
  ],
  /** Permissions come from Role.permissions when roleId is set */
  CUSTOM: [],
};

export function permissionsForRole(role: UserRole): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

function filterValidPermissions(list: string[] | null | undefined): Permission[] {
  if (!list?.length) return [];
  const allowed = new Set<string>(PERMISSIONS);
  return list.filter((p) => allowed.has(p)) as Permission[];
}

/** Permissions from one Role row: DB list wins; else system key matrix. */
export function permissionsFromRoleRow(
  roleKey: UserRole | string,
  rolePermissions?: string[] | null,
): Permission[] {
  const fromDb = filterValidPermissions(rolePermissions);
  if (fromDb.length > 0) return fromDb;
  const key = roleKey as UserRole;
  return permissionsForRole(key);
}

/** Resolve effective permissions: custom Role row wins over enum matrix. */
export function resolvePermissions(
  role: UserRole,
  rolePermissions?: string[] | null,
): Permission[] {
  return permissionsFromRoleRow(role, rolePermissions);
}

/** Union permissions from primary role + all assigned Role rows. */
export function resolvePermissionsUnion(
  primaryRole: UserRole,
  primaryPermissions: string[] | null | undefined,
  additionalRoles: Array<{ key: string; permissions: string[] }> = [],
): Permission[] {
  const set = new Set<Permission>();
  for (const p of permissionsFromRoleRow(primaryRole, primaryPermissions)) {
    set.add(p);
  }
  for (const row of additionalRoles) {
    const key =
      row.key && row.key in ROLE_PERMISSIONS
        ? (row.key as UserRole)
        : UserRole.CUSTOM;
    for (const p of permissionsFromRoleRow(key, row.permissions)) {
      set.add(p);
    }
  }
  return [...set];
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
