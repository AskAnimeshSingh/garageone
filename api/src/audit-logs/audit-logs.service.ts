import { Injectable } from '@nestjs/common';
import { isoDate } from '../common/enum.util';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(limit = 100) {
    const take = Math.min(Math.max(limit, 1), 500);
    const rows = await this.prisma.auditLog.findMany({
      take,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId ?? undefined,
      userName: row.user?.name,
      userEmail: row.user?.email,
      action: row.action,
      entity: row.entity,
      entityId: row.entityId ?? undefined,
      meta: row.meta ?? undefined,
      createdAt: isoDate(row.createdAt),
    }));
  }
}
