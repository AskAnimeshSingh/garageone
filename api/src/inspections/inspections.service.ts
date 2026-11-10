import { Injectable, NotFoundException } from '@nestjs/common';
import { InspectionLevel } from '@prisma/client';
import { enumFromApi } from '../common/enum.util';
import { mapInspection } from '../common/workshop.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInspectionDto } from './dto/create-inspection.dto';
import { UpdateInspectionDto } from './dto/update-inspection.dto';

const include = { items: true } as const;

@Injectable()
export class InspectionsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(branchId: string, id: string) {
    const row = await this.prisma.inspectionReport.findFirst({
      where: { id, branchId },
      include,
    });
    if (!row) throw new NotFoundException('Inspection not found');
    return mapInspection(row);
  }

  async update(branchId: string, id: string, dto: UpdateInspectionDto) {
    const existing = await this.prisma.inspectionReport.findFirst({
      where: { id, branchId },
    });
    if (!existing) throw new NotFoundException('Inspection not found');

    const data: Parameters<typeof this.prisma.inspectionReport.update>[0]['data'] =
      {
        ...(dto.repairOrderId !== undefined
          ? { repairOrderId: dto.repairOrderId }
          : {}),
        ...(dto.customerId !== undefined ? { customerId: dto.customerId } : {}),
        ...(dto.vehicleId !== undefined ? { vehicleId: dto.vehicleId } : {}),
        ...(dto.complaints !== undefined ? { complaints: dto.complaints } : {}),
        ...(dto.mediaNotes !== undefined ? { mediaNotes: dto.mediaNotes } : {}),
        ...(dto.signed !== undefined ? { signed: dto.signed } : {}),
        ...(dto.creatorName !== undefined ? { creatorName: dto.creatorName } : {}),
        ...(dto.odometerKm !== undefined ? { odometerKm: dto.odometerKm } : {}),
        ...(dto.fuelLevel !== undefined ? { fuelLevel: dto.fuelLevel } : {}),
        ...(dto.sharedVia !== undefined ? { sharedVia: dto.sharedVia } : {}),
      };

    if (dto.items) {
      await this.prisma.inspectionItem.deleteMany({ where: { inspectionId: id } });
      data.items = {
        create: dto.items.map((item) => ({
          area: item.area,
          level: enumFromApi<InspectionLevel>(
            item.level,
            Object.values(InspectionLevel),
          ),
          comments: item.comments ?? '',
        })),
      };
    }

    const row = await this.prisma.inspectionReport.update({
      where: { id },
      data,
      include,
    });
    return mapInspection(row);
  }

  async list(branchId: string) {
    const rows = await this.prisma.inspectionReport.findMany({
      where: { branchId },
      include,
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
      include,
    });
    return mapInspection(row);
  }
}
