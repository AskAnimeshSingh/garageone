import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@prisma/client';
import type { RequestUser } from '../../auth/auth.types';
import {
  PERMISSIONS_KEY,
  PERMISSIONS_MODE_KEY,
  type PermissionsMode,
} from '../decorators/permissions.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import {
  roleHasAllPermissions,
  roleHasAnyPermission,
  type Permission,
} from '../rbac/permissions';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const required =
      this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    // No @RequirePermissions → authenticated-only (JwtAuthGuard already ran)
    if (required.length === 0) return true;

    const mode =
      this.reflector.getAllAndOverride<PermissionsMode>(PERMISSIONS_MODE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'all';

    const req = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const user = req.user;
    if (!user?.role) {
      throw new ForbiddenException('Missing role on user');
    }

    const role = user.role as UserRole;
    const ok =
      mode === 'any'
        ? roleHasAnyPermission(role, required)
        : roleHasAllPermissions(role, required);

    if (!ok) {
      throw new ForbiddenException(
        `Role "${role}" lacks required permission(s): ${required.join(', ')}`,
      );
    }
    return true;
  }
}
