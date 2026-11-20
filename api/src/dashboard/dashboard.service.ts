import { Injectable } from '@nestjs/common';
import { JobCardStatus } from '@prisma/client';
import { mapRepairOrder, mapTechnician } from '../common/workshop.mapper';
import type { BranchIdFilter } from '../common/workshop-scope';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async stats(
    branchFilter: BranchIdFilter,
    opts?: { byBranch?: boolean; from?: string; to?: string },
  ) {
    const whereBranch =
      typeof branchFilter === 'string'
        ? { branchId: branchFilter }
        : { branchId: branchFilter };

    const fromDate = opts?.from ? new Date(`${opts.from}T00:00:00.000Z`) : null;
    const toDate = opts?.to ? new Date(`${opts.to}T23:59:59.999Z`) : null;
    const createdInRange =
      fromDate && toDate
        ? { createdAt: { gte: fromDate, lte: toDate } }
        : {};

    const repairOrders = await this.prisma.repairOrder.findMany({
      where: {
        ...whereBranch,
        ...createdInRange,
        deletedAt: null,
      },
      include: { laborLines: true, partLines: true, branch: true },
      orderBy: { createdAt: 'desc' },
    });
    const bookings = await this.prisma.booking.findMany({
      where: {
        ...whereBranch,
        ...(fromDate && toDate
          ? { date: { gte: fromDate, lte: toDate } }
          : {}),
      },
    });
    const technicians = await this.prisma.technician.findMany({
      where: whereBranch,
    });

    const byStatus = {
      not_started: 0,
      ongoing: 0,
      waiting_for_parts: 0,
      waiting_for_approval: 0,
      ready_for_delivery: 0,
      delivered: 0,
    };
    for (const ro of repairOrders) {
      const key = ro.status.toLowerCase() as keyof typeof byStatus;
      if (key in byStatus) byStatus[key] += 1;
    }

    const active = repairOrders.filter(
      (r) => r.status !== JobCardStatus.DELIVERED,
    );
    const avgComplete =
      active.length === 0
        ? 0
        : Math.round(
            active.reduce((s, r) => s + r.percentComplete, 0) / active.length,
          );

    const today = new Date().toISOString().slice(0, 10);
    const bookingsInScope = bookings.filter((b) => {
      const d = b.date.toISOString().slice(0, 10);
      if (opts?.from && opts?.to) return d >= opts.from && d <= opts.to;
      return d === today;
    });

    const base = {
      byStatus,
      activeCount: active.length,
      waitingCustomers: active.filter((r) => r.customerWaiting).length,
      bookingsToday: bookingsInScope.length,
      avgComplete,
      technicians: technicians.map(mapTechnician),
      recentRos: repairOrders.slice(0, 6).map(mapRepairOrder),
      scope:
        typeof branchFilter === 'string'
          ? { mode: 'single' as const, branchId: branchFilter }
          : { mode: 'all' as const, branchIds: branchFilter.in },
    };

    if (!opts?.byBranch || typeof branchFilter === 'string') {
      return { ...base, byBranch: [] as Array<Record<string, unknown>> };
    }

    const branchIds = branchFilter.in;
    const branches = await this.prisma.branch.findMany({
      where: { id: { in: branchIds } },
      select: { id: true, name: true, code: true, city: true },
      orderBy: { name: 'asc' },
    });

    const byBranch = branches.map((b) => {
      const ros = repairOrders.filter((r) => r.branchId === b.id);
      const activeRos = ros.filter((r) => r.status !== JobCardStatus.DELIVERED);
      const branchBookings = bookings.filter((x) => x.branchId === b.id);
      return {
        branchId: b.id,
        branchName: b.name,
        code: b.code,
        city: b.city,
        activeCount: activeRos.length,
        waitingCustomers: activeRos.filter((r) => r.customerWaiting).length,
        bookingsToday: branchBookings.filter((x) => {
          const d = x.date.toISOString().slice(0, 10);
          if (opts?.from && opts?.to) return d >= opts.from && d <= opts.to;
          return d === today;
        }).length,
        avgComplete:
          activeRos.length === 0
            ? 0
            : Math.round(
                activeRos.reduce((s, r) => s + r.percentComplete, 0) /
                  activeRos.length,
              ),
        openRos: ros.filter((r) => r.status !== JobCardStatus.DELIVERED).length,
        technicians: technicians.filter((t) => t.branchId === b.id).length,
      };
    });

    return { ...base, byBranch };
  }
}
