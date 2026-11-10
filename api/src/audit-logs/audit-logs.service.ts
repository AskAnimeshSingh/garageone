import { Injectable } from '@nestjs/common';
import { isoDate } from '../common/enum.util';
import { PrismaService } from '../prisma/prisma.service';
import { buildExcelReport } from '../reports/exporters/excel.exporter';
import { buildPdfReport } from '../reports/exporters/pdf.exporter';
import type { ReportResult } from '../reports/report.types';

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(params: {
    limit?: number;
    userId?: string;
    action?: string;
    entity?: string;
    dateFrom?: string;
    dateTo?: string;
    tenantId?: string;
    branchId?: string;
  }) {
    const take = Math.min(Math.max(params.limit ?? 100, 1), 500);
    const dateFrom = params.dateFrom ? new Date(params.dateFrom) : undefined;
    const dateTo = params.dateTo ? new Date(params.dateTo) : undefined;
    if (dateTo) dateTo.setHours(23, 59, 59, 999);

    const rows = await this.prisma.auditLog.findMany({
      take,
      orderBy: { createdAt: 'desc' },
      where: {
        ...(params.tenantId ? { tenantId: params.tenantId } : {}),
        ...(params.branchId ? { branchId: params.branchId } : {}),
        ...(params.userId ? { userId: params.userId } : {}),
        ...(params.action
          ? { action: { contains: params.action, mode: 'insensitive' } }
          : {}),
        ...(params.entity
          ? { entity: { contains: params.entity, mode: 'insensitive' } }
          : {}),
        ...(dateFrom || dateTo
          ? {
              createdAt: {
                ...(dateFrom ? { gte: dateFrom } : {}),
                ...(dateTo ? { lte: dateTo } : {}),
              },
            }
          : {}),
      },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId ?? undefined,
      userName: row.user?.name,
      userEmail: row.user?.email,
      tenantId: row.tenantId ?? undefined,
      branchId: row.branchId ?? undefined,
      action: row.action,
      entity: row.entity,
      entityId: row.entityId ?? undefined,
      meta: row.meta ?? undefined,
      createdAt: isoDate(row.createdAt),
    }));
  }

  async export(
    format: 'pdf' | 'xlsx',
    params: Parameters<AuditLogsService['list']>[0],
  ) {
    const rows = await this.list({ ...params, limit: 500 });
    const report: ReportResult = {
      type: 'job_status',
      module: 'operations',
      title: 'Audit Log Export',
      generatedAt: new Date().toISOString(),
      filtersApplied: Object.fromEntries(
        Object.entries(params)
          .filter(([, v]) => v !== undefined && v !== '')
          .map(([k, v]) => [k, String(v)]),
      ),
      columns: [
        { key: 'createdAt', label: 'When' },
        { key: 'userName', label: 'User' },
        { key: 'action', label: 'Action' },
        { key: 'entity', label: 'Entity' },
        { key: 'entityId', label: 'Entity ID' },
      ],
      rows: rows.map((r) => ({
        createdAt: r.createdAt,
        userName: r.userName ?? r.userEmail ?? '',
        action: r.action,
        entity: r.entity,
        entityId: r.entityId ?? '',
      })),
      summary: [{ label: 'Rows', value: rows.length }],
    };
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'pdf') {
      return {
        buffer: await buildPdfReport(report),
        contentType: 'application/pdf',
        filename: `audit-log-${stamp}.pdf`,
      };
    }
    return {
      buffer: await buildExcelReport(report),
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `audit-log-${stamp}.xlsx`,
    };
  }
}
