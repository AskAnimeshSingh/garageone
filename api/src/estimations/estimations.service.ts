import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { BranchIdFilter } from '../common/workshop-scope';
import {
  EstimationStatus,
  JobCardStatus,
  PaymentType,
} from '@prisma/client';
import { enumFromApi } from '../common/enum.util';
import { mapEstimation, mapRepairOrder } from '../common/workshop.mapper';
import type { RequestUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEstimationDto } from './dto/create-estimation.dto';
import { UpdateEstimationDto } from './dto/update-estimation.dto';

const include = { laborLines: true, partLines: true } as const;

@Injectable()
export class EstimationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(branchId: BranchIdFilter) {
    const rows = await this.prisma.estimation.findMany({
      where: { branchId, status: { not: EstimationStatus.DENIED } },
      include,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapEstimation);
  }

  async get(branchId: BranchIdFilter, id: string) {
    const row = await this.prisma.estimation.findFirst({
      where: { id, branchId, status: { not: EstimationStatus.DENIED } },
      include,
    });
    if (!row) throw new NotFoundException('Estimation not found');
    return mapEstimation(row);
  }

  async update(branchId: BranchIdFilter, id: string, dto: UpdateEstimationDto) {
    const existing = await this.prisma.estimation.findFirst({
      where: { id, branchId },
      include,
    });
    if (!existing) throw new NotFoundException('Estimation not found');
    if (
      existing.status === EstimationStatus.APPROVED ||
      existing.status === EstimationStatus.DENIED
    ) {
      throw new BadRequestException(
        'Approved or denied estimations cannot be edited',
      );
    }

    const data: Parameters<typeof this.prisma.estimation.update>[0]['data'] = {
      ...(dto.customerId !== undefined ? { customerId: dto.customerId } : {}),
      ...(dto.vehicleId !== undefined ? { vehicleId: dto.vehicleId } : {}),
      ...(dto.discountPercent !== undefined
        ? { discountPercent: dto.discountPercent }
        : {}),
      ...(dto.status !== undefined
        ? {
            status: enumFromApi<EstimationStatus>(
              dto.status,
              Object.values(EstimationStatus),
            ),
          }
        : {}),
      ...(dto.sharedVia !== undefined ? { sharedVia: dto.sharedVia } : {}),
      ...(dto.validUntil !== undefined
        ? { validUntil: dto.validUntil ? new Date(dto.validUntil) : null }
        : {}),
      ...(dto.taxPercent !== undefined ? { taxPercent: dto.taxPercent } : {}),
      ...(dto.internalNotes !== undefined
        ? { internalNotes: dto.internalNotes }
        : {}),
      ...(dto.customerNotes !== undefined
        ? { customerNotes: dto.customerNotes }
        : {}),
    };

    if (dto.laborLines) {
      await this.prisma.laborLine.deleteMany({ where: { estimationId: id } });
      data.laborLines = {
        create: dto.laborLines.map((l) => ({
          description: l.description,
          hours: l.hours,
          rate: l.rate,
          amount: l.amount,
          laborCode: l.laborCode ?? '',
          serviceCategory: l.serviceCategory ?? '',
        })),
      };
    }
    if (dto.partLines) {
      await this.prisma.partLine.deleteMany({ where: { estimationId: id } });
      data.partLines = {
        create: dto.partLines.map((p) => ({
          partNumber: p.partNumber,
          partName: p.partName,
          qty: p.qty,
          unitPrice: p.unitPrice,
          amount: p.amount,
          warehouseLocation: p.warehouseLocation ?? '',
        })),
      };
    }

    const row = await this.prisma.estimation.update({
      where: { id },
      data,
      include,
    });
    return mapEstimation(row);
  }

  async create(branchId: string, dto: CreateEstimationDto, creator: RequestUser) {
    const count = await this.prisma.estimation.count({ where: { branchId } });
    const estimationNumber = `EST-2026-${String(300 + count + 1).padStart(4, '0')}`;
    const row = await this.prisma.estimation.create({
      data: {
        branchId,
        estimationNumber,
        customerId: dto.customerId,
        vehicleId: dto.vehicleId,
        discountPercent: dto.discountPercent ?? 0,
        status: dto.status
          ? enumFromApi<EstimationStatus>(
              dto.status,
              Object.values(EstimationStatus),
            )
          : EstimationStatus.DRAFT,
        creatorId: creator.id,
        creatorName: creator.name,
        sharedVia: dto.sharedVia ?? [],
        validUntil: dto.validUntil ? new Date(dto.validUntil) : undefined,
        taxPercent: dto.taxPercent ?? 0,
        internalNotes: dto.internalNotes ?? '',
        customerNotes: dto.customerNotes ?? '',
        laborLines: dto.laborLines?.length
          ? { create: dto.laborLines }
          : undefined,
        partLines: dto.partLines?.length ? { create: dto.partLines } : undefined,
      },
      include,
    });
    return mapEstimation(row);
  }

  async approve(branchId: BranchIdFilter, id: string, creator: RequestUser) {
    const est = await this.prisma.estimation.findFirst({
      where: { id, branchId },
      include,
    });
    if (!est) throw new NotFoundException('Estimation not found');

    const writeBranch = est.branchId;
    const roCount = await this.prisma.repairOrder.count({
      where: { branchId: writeBranch },
    });
    const roNumber = `RO-2026-${String(880 + roCount + 1).padStart(4, '0')}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.estimation.update({
        where: { id },
        data: { status: EstimationStatus.APPROVED },
        include,
      });
      const ro = await tx.repairOrder.create({
        data: {
          branchId: writeBranch,
          roNumber,
          customerId: est.customerId,
          vehicleId: est.vehicleId,
          paymentType: PaymentType.CASH,
          customerWaiting: false,
          status: JobCardStatus.NOT_STARTED,
          percentComplete: 0,
          creatorId: creator.id,
          creatorName: creator.name,
          advisorId: creator.id,
          advisorName: creator.name,
          discountPercent: est.discountPercent,
          complaints: `Converted from ${est.estimationNumber}`,
          laborLines: {
            create: est.laborLines.map((l) => ({
              description: l.description,
              hours: l.hours,
              rate: l.rate,
              amount: l.amount,
              laborCode: l.laborCode,
              serviceCategory: l.serviceCategory,
            })),
          },
          partLines: {
            create: est.partLines.map((p) => ({
              partNumber: p.partNumber,
              partName: p.partName,
              qty: p.qty,
              unitPrice: p.unitPrice,
              amount: p.amount,
              warehouseLocation: p.warehouseLocation,
            })),
          },
        },
        include,
      });
      return { estimation: updated, repairOrder: ro };
    });

    return {
      estimation: mapEstimation(result.estimation),
      repairOrder: mapRepairOrder(result.repairOrder),
    };
  }

  async deny(branchId: BranchIdFilter, id: string) {
    const est = await this.prisma.estimation.findFirst({
      where: { id, branchId },
      include,
    });
    if (!est) throw new NotFoundException('Estimation not found');
    const updated = await this.prisma.estimation.update({
      where: { id },
      data: { status: EstimationStatus.DENIED },
      include,
    });
    return mapEstimation(updated);
  }

  async remove(branchId: BranchIdFilter, id: string) {
    const est = await this.prisma.estimation.findFirst({
      where: { id, branchId, status: { not: EstimationStatus.DENIED } },
      include,
    });
    if (!est) throw new NotFoundException('Estimation not found');
    if (est.status === EstimationStatus.APPROVED) {
      throw new BadRequestException('Approved estimations cannot be deleted');
    }
    return this.deny(branchId, id);
  }
}
