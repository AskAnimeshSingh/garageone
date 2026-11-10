import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import type { Request } from 'express';
import type { RequestUser } from '../../auth/auth.types';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'passwordHash',
  'currentpassword',
  'newpassword',
  'token',
  'secret',
  'twofactorsecret',
  'twoFactorSecret',
]);

function bodyKeyMeta(body: unknown): Record<string, unknown> | undefined {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return undefined;
  const keys = Object.keys(body as Record<string, unknown>).filter(
    (k) => !SENSITIVE_KEYS.has(k.toLowerCase()),
  );
  return keys.length ? { bodyKeys: keys } : undefined;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request & { user?: RequestUser }>();
    const method = req.method?.toUpperCase() ?? '';

    if (!['POST', 'PATCH', 'DELETE'].includes(method)) {
      return next.handle();
    }

    const rawUrl = req.originalUrl ?? req.url ?? '';
    if (rawUrl.includes('/auth/login')) {
      return next.handle();
    }

    const controllerName = context.getClass().name.replace(/Controller$/, '');
    const routePath = req.route?.path ? String(req.route.path) : rawUrl.split('?')[0];
    const action = `${method} ${routePath}`;
    const entityId =
      typeof req.params?.id === 'string'
        ? req.params.id
        : typeof req.params?.roId === 'string'
          ? req.params.roId
          : undefined;
    const meta = bodyKeyMeta(req.body);

    return next.handle().pipe(
      tap(() => {
        void this.prisma.auditLog
          .create({
            data: {
              userId: req.user?.id,
              tenantId: req.user?.tenantId,
              branchId: req.user?.branchId,
              action,
              entity: controllerName,
              entityId,
              meta: meta ? (meta as Prisma.InputJsonValue) : undefined,
            },
          })
          .catch(() => undefined);
      }),
    );
  }
}
