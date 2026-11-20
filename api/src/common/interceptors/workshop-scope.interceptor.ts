import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, from, switchMap } from 'rxjs';
import type { Request } from 'express';
import type { RequestUser } from '../../auth/auth.types';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveWorkshopScope } from '../workshop-scope';

@Injectable()
export class WorkshopScopeInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<
      Request & { user?: RequestUser }
    >();
    const user = req.user;
    if (!user?.tenantId) {
      return next.handle();
    }

    const headerRaw =
      req.headers['x-workshop-id'] ?? req.headers['X-Workshop-Id'];
    const headerValue = Array.isArray(headerRaw) ? headerRaw[0] : headerRaw;

    return from(
      this.prisma.branch.findMany({
        where: { tenantId: user.tenantId },
        select: { id: true },
        orderBy: { name: 'asc' },
      }),
    ).pipe(
      switchMap((branches) => {
        user.workshopScope = resolveWorkshopScope({
          user,
          headerValue,
          tenantBranchIds: branches.map((b) => b.id),
        });
        return next.handle();
      }),
    );
  }
}
