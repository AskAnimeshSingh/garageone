import { Injectable } from '@nestjs/common';
import { JobCardStatus } from '@prisma/client';
import { mapRepairOrder, mapTechnician } from '../common/workshop.mapper';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async stats(branchId: string) {
    const repairOrders = await this.prisma.repairOrder.findMany({
      where: { branchId },
      include: { laborLines: true, partLines: true },
      orderBy: { createdAt: 'desc' },
    });
    const bookings = await this.prisma.booking.findMany({ where: { branchId } });
    const technicians = await this.prisma.technician.findMany({
      where: { branchId },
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

    return {
      byStatus,
      activeCount: active.length,
      waitingCustomers: active.filter((r) => r.customerWaiting).length,
      bookingsToday: bookings.filter(
        (b) => b.date.toISOString().slice(0, 10) === today,
      ).length,
      avgComplete,
      technicians: technicians.map(mapTechnician),
      recentRos: repairOrders.slice(0, 6).map(mapRepairOrder),
    };
  }
}
