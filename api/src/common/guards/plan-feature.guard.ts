import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RequestUser } from '../../auth/auth.types';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/** Workshop API prefixes that require a subscription module. */
const FEATURE_BY_PREFIX: Array<[string, string]> = [
  ['/customers', 'operations'],
  ['/vehicles', 'operations'],
  ['/bookings', 'operations'],
  ['/repair-orders', 'operations'],
  ['/estimations', 'operations'],
  ['/inspections', 'operations'],
  ['/technicians', 'operations'],
  ['/parts', 'parts'],
  ['/suppliers', 'parts'],
  ['/purchase-orders', 'parts'],
  ['/accounting', 'accounting'],
  ['/invoices', 'accounting'],
  ['/hr', 'hr'],
  ['/employees', 'hr'],
  ['/attendance', 'hr'],
  ['/leave', 'hr'],
  ['/crm', 'crm'],
  ['/leads', 'crm'],
  ['/campaigns', 'crm'],
  ['/reports', 'reports'],
];

@Injectable()
export class PlanFeatureGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<{
      user?: RequestUser;
      path?: string;
      url?: string;
    }>();
    const user = req.user;
    if (!user) return true;
    if (user.role === 'PLATFORM_ADMIN') return true;

    const path = (req.path || req.url || '').split('?')[0];
    const rule = FEATURE_BY_PREFIX.find(([prefix]) => path.startsWith(prefix));
    if (!rule) return true;

    const features = user.planFeatures ?? [];
    // No plan row yet (legacy) — do not lock the workshop out.
    if (!features.length) return true;
    if (features.includes('all') || features.includes(rule[1])) return true;
    // Reports stay available when any business module is included.
    if (rule[1] === 'reports' && features.some((f) => f !== 'reports')) return true;

    throw new ForbiddenException(
      `Your subscription plan does not include the ${rule[1]} module.`,
    );
  }
}
