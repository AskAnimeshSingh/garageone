import { ForbiddenException } from '@nestjs/common';
import type { Branch, Tenant } from '@prisma/client';

export type SubscriptionState =
  | 'active'
  | 'trial'
  | 'suspended'
  | 'expired'
  | 'inactive';

type TenantAccessInput = Pick<
  Tenant,
  'status' | 'subscriptionEndsAt' | 'isPlatform' | 'suspendedReason'
>;

export function subscriptionState(tenant: TenantAccessInput): SubscriptionState {
  if (tenant.isPlatform) return 'active';
  if (tenant.status === 'suspended' || tenant.status === 'deleted') {
    return 'suspended';
  }
  if (tenant.subscriptionEndsAt && tenant.subscriptionEndsAt.getTime() < Date.now()) {
    return 'expired';
  }
  if (tenant.status !== 'active' && tenant.status !== 'trial') {
    return 'inactive';
  }
  return 'active';
}

/**
 * Subscription gate for the Workshop Panel.
 * The Super Panel (platform tenant) is always allowed.
 */
export function assertWorkshopAccess(
  tenant: TenantAccessInput,
  branch?: Pick<Branch, 'isActive'> | null,
) {
  if (tenant.isPlatform) return;

  const state = subscriptionState(tenant);
  if (state === 'suspended') {
    throw new ForbiddenException(
      tenant.suspendedReason
        ? `Workshop account is suspended: ${tenant.suspendedReason}`
        : 'Workshop account is suspended. Contact GarageOne support.',
    );
  }
  if (state === 'expired') {
    throw new ForbiddenException(
      'Subscription has expired. Contact GarageOne support to renew access.',
    );
  }
  if (state === 'inactive') {
    throw new ForbiddenException(
      'Workshop account is not active. Contact GarageOne support.',
    );
  }

  if (branch && !branch.isActive) {
    throw new ForbiddenException(
      'Your workshop is inactive. Contact your Workshop Owner.',
    );
  }
}
