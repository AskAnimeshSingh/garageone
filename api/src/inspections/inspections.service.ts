import { Injectable } from '@nestjs/common';
import { InspectionLevel } from '@prisma/client';
import { enumFromApi } from '../common/enum.util';
import { mapInspection } from '../common/workshop.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInspectionDto } from './dto/create-inspection.dto';

@Injectable()
export class InspectionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(branchId: string) {
    const rows = await this.prisma.inspectionReport.findMany({
      where: { branchId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapInspection);
  }

  async create(branchId: string, dto: CreateInspectionDto) {
    const count = await this.prisma.inspectionReport.count({
      where: { branchId },
    });
    const inspectionNumber = `INS-2026-${String(190 + count + 1).padStart(4, '0')}`;
    const row = await this.prisma.inspectionReport.create({
      data: {
        branchId,
        inspectionNumber,
        repairOrderId: dto.repairOrderId,
        customerId: dto.customerId,
        vehicleId: dto.vehicleId,
        complaints: dto.complaints ?? '',
        mediaNotes: dto.mediaNotes ?? '',
        signed: dto.signed ?? false,
        creatorName: dto.creatorName,
        odometerKm: dto.odometerKm,
        fuelLevel: dto.fuelLevel ?? '',
        sharedVia: dto.sharedVia ?? [],
        items: dto.items?.length
          ? {
              create: dto.items.map((item) => ({
                area: item.area,
                level: enumFromApi<InspectionLevel>(
                  item.level,
                  Object.values(InspectionLevel),
                ),
                comments: item.comments ?? '',
              })),
            }
          : undefined,
      },
      include: { items: true },
    });
    return mapInspection(row);
  }
}
