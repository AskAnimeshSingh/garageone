import { SetMetadata } from '@nestjs/common';
import type { Permission } from '../rbac/permissions';

export const PERMISSIONS_KEY = 'permissions';
export const PERMISSIONS_MODE_KEY = 'permissions_mode';

export type PermissionsMode = 'all' | 'any';

/** Require the current user role to have these permissions. */
export const RequirePermissions = (
  ...permissions: Permission[]
) => SetMetadata(PERMISSIONS_KEY, permissions);

/** Use with RequirePermissions — default is 'all'. */
export const PermissionsMode = (mode: PermissionsMode) =>
  SetMetadata(PERMISSIONS_MODE_KEY, mode);
