import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import type { RequestUser } from '../auth/auth.types';

/** Prisma-friendly branch filter for list/get queries. */
export type BranchIdFilter = string | { in: string[] };

export type WorkshopScopeMode = 'single' | 'all';

export interface WorkshopScope {
  mode: WorkshopScopeMode;
  /** Branches the caller may read in this request. */
  branchIds: string[];
  /** Branch used for create/write when "all" is selected (home branch). */
  writeBranchId: string;
  canSwitch: boolean;
}

/**
 * PRD: only Owner may use Authorized Branch Selection across workshops.
 * Workshop in-charge (GARAGE_OWNER) and all other roles stay on their assigned branch.
 */
export function canSwitchWorkshops(role: UserRole): boolean {
  return role === UserRole.SUPER_ADMIN;
}

export function readBranchFilter(user: RequestUser): BranchIdFilter {
  const scope = user.workshopScope;
  if (!scope) return user.branchId;
  if (scope.mode === 'single' || scope.branchIds.length === 1) {
    return scope.branchIds[0] ?? scope.writeBranchId;
  }
  return { in: scope.branchIds };
}

export function writeBranchId(user: RequestUser): string {
  return user.workshopScope?.writeBranchId ?? user.branchId;
}

/**
 * Resolve workshop scope from X-Workshop-Id header.
 * Values: "all" | <branchUuid> | empty (defaults: all for owners, home for others).
 */
export function resolveWorkshopScope(input: {
  user: RequestUser;
  headerValue?: string | null;
  tenantBranchIds: string[];
}): WorkshopScope {
  const { user, tenantBranchIds } = input;
  const header = (input.headerValue ?? '').trim();
  const canSwitch = canSwitchWorkshops(user.role);
  const allowed = new Set(tenantBranchIds);

  if (!canSwitch) {
    if (header && header !== 'all' && header !== user.branchId) {
      throw new ForbiddenException('Your role is limited to one workshop');
    }
    return {
      mode: 'single',
      branchIds: [user.branchId],
      writeBranchId: user.branchId,
      canSwitch: false,
    };
  }

  if (!tenantBranchIds.length) {
    throw new BadRequestException('No workshops configured for this tenant');
  }

  // Default for owners: whole-tenant monitoring
  if (!header || header.toLowerCase() === 'all') {
    return {
      mode: 'all',
      branchIds: tenantBranchIds,
      writeBranchId: allowed.has(user.branchId)
        ? user.branchId
        : tenantBranchIds[0]!,
      canSwitch: true,
    };
  }

  if (!allowed.has(header)) {
    throw new ForbiddenException('Workshop is outside your tenant');
  }

  return {
    mode: 'single',
    branchIds: [header],
    writeBranchId: header,
    canSwitch: true,
  };
}
