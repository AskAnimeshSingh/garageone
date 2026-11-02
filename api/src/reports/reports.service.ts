import { Injectable } from '@nestjs/common';
import { EstimationStatus, InvoiceStatus, JobCardStatus } from '@prisma/client';
import { enumToApi, isoDate } from '../common/enum.util';
import { mapSparePart, mapTechnician } from '../common/workshop.mapper';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async operations(branchId: string) {
    const repairOrders = await this.prisma.repairOrder.findMany({
      where: { branchId },
      orderBy: { createdAt: 'desc' },
    });
    const estimations = await this.prisma.estimation.findMany({
      where: { branchId },
    });
    const invoices = await this.prisma.invoice.findMany({ where: { branchId } });
    const parts = await this.prisma.sparePart.findMany({ where: { branchId } });
    const technicians = await this.prisma.technician.findMany({
      where: { branchId },
    });

    const jobStatusCounts: Record<string, number> = {};
    for (const status of Object.values(JobCardStatus)) {
      jobStatusCounts[enumToApi(status)] = 0;
    }
    for (const ro of repairOrders) {
      jobStatusCounts[enumToApi(ro.status)] += 1;
    }

    const now = Date.now();
    const wipAging = repairOrders
      .filter((ro) => ro.status !== JobCardStatus.DELIVERED)
      .map((ro) => ({
        id: ro.id,
        roNumber: ro.roNumber,
        status: enumToApi(ro.status),
        daysOpen: Math.max(
          0,
          Math.floor((now - ro.createdAt.getTime()) / (1000 * 60 * 60 * 24)),
        ),
        createdAt: isoDate(ro.createdAt),
      }))
      .sort((a, b) => b.daysOpen - a.daysOpen);

    const advisorMap = new Map<
      string,
      { creatorName: string; repairOrders: number; estimationsApproved: number; estimationsDenied: number }
    >();

    for (const ro of repairOrders) {
      const key = ro.creatorName || ro.advisorName || 'Unknown';
      const row = advisorMap.get(key) ?? {
        creatorName: key,
        repairOrders: 0,
        estimationsApproved: 0,
        estimationsDenied: 0,
      };
      row.repairOrders += 1;
      advisorMap.set(key, row);
    }

    for (const est of estimations) {
      const key = est.creatorName || 'Unknown';
      const row = advisorMap.get(key) ?? {
        creatorName: key,
        repairOrders: 0,
        estimationsApproved: 0,
        estimationsDenied: 0,
      };
      if (est.status === EstimationStatus.APPROVED) row.estimationsApproved += 1;
      if (est.status === EstimationStatus.DENIED) row.estimationsDenied += 1;
      advisorMap.set(key, row);
    }

    const unpaid = invoices.filter(
      (inv) =>
        inv.status !== InvoiceStatus.PAID && inv.status !== InvoiceStatus.VOID,
    );
    const unpaidInvoices = {
      count: unpaid.length,
      amount: unpaid.reduce((s, i) => s + (i.totalAmount - i.paidAmount), 0),
    };

    const lowStockParts = parts
      .filter((p) => p.minReorderQty > 0 && p.quantity <= p.minReorderQty)
      .map(mapSparePart);

    return {
      jobStatusCounts,
      wipAging,
      advisorStats: [...advisorMap.values()].sort(
        (a, b) => b.repairOrders - a.repairOrders,
      ),
      unpaidInvoices,
      lowStockParts,
      technicianLoad: technicians.map(mapTechnician),
    };
  }
}
