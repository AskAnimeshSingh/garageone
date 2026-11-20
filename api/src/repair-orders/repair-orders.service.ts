import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { BranchIdFilter } from '../common/workshop-scope';
import {
  InvoiceStatus,
  JobCardStatus,
  PaymentType,
  Prisma,
  TechnicianStatus,
} from '@prisma/client';
import { AccountingService } from '../accounting/accounting.service';
import { notDeleted } from '../common/soft-delete.util';
import { enumFromApi } from '../common/enum.util';
import {
  mapCustomer,
  mapRepairOrder,
  mapVehicle,
} from '../common/workshop.mapper';
import type { RequestUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CreateRepairOrderDto } from './dto/create-repair-order.dto';
import { UpdateJobStatusDto } from './dto/update-status.dto';
import { UpdateRepairOrderDto } from './dto/update-repair-order.dto';

const roInclude = { laborLines: true, partLines: true } as const;

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function textsSimilar(a: string, b: string) {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb || na.length < 3 || nb.length < 3) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const wordsA = na.split(' ').filter((w) => w.length > 3);
  const wordsB = new Set(nb.split(' ').filter((w) => w.length > 3));
  if (wordsA.length === 0 || wordsB.size === 0) return false;
  const overlap = wordsA.filter((w) => wordsB.has(w)).length;
  return overlap >= Math.min(2, Math.min(wordsA.length, wordsB.size));
}

function buildDuplicateWarnings(
  current: { laborLines: { description: string }[]; partLines: { partNumber: string; partName: string }[] },
  history: Array<{ roNumber: string; status: JobCardStatus; laborLines: { description: string }[]; partLines: { partNumber: string; partName: string }[] }>,
) {
  const warnings: string[] = [];
  const seen = new Set<string>();
  for (const prior of history) {
    for (const lab of current.laborLines) {
      for (const prev of prior.laborLines) {
        if (!textsSimilar(lab.description, prev.description)) continue;
        const key = `l:${lab.description}:${prior.roNumber}`;
        if (seen.has(key)) continue;
        seen.add(key);
        warnings.push(
          `Labor "${lab.description}" looks similar to prior RO ${prior.roNumber} (${prior.status.toLowerCase().replace(/_/g, ' ')})`,
        );
      }
    }
    for (const part of current.partLines) {
      for (const prev of prior.partLines) {
        const match =
          part.partNumber.toLowerCase() === prev.partNumber.toLowerCase() ||
          textsSimilar(part.partName, prev.partName);
        if (!match) continue;
        const key = `p:${part.partNumber}:${prior.roNumber}`;
        if (seen.has(key)) continue;
        seen.add(key);
        warnings.push(
          `Part ${part.partNumber} (${part.partName}) was used on RO ${prior.roNumber}`,
        );
      }
    }
  }
  return warnings;
}

@Injectable()
export class RepairOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly accounting: AccountingService,
  ) {}

  async list(branchId: BranchIdFilter, query = '') {
    const q = query.trim().toLowerCase();
    const rows = await this.prisma.repairOrder.findMany({
      where: { branchId, ...notDeleted },
      include: roInclude,
      orderBy: { createdAt: 'desc' },
    });
    if (!q) return rows.map(mapRepairOrder);

    const customers = await this.prisma.customer.findMany({ where: { branchId } });
    const vehicles = await this.prisma.vehicle.findMany({ where: { branchId } });
    const filtered = rows.filter((ro) => {
      const customer = customers.find((c) => c.id === ro.customerId);
      const vehicle = vehicles.find((v) => v.id === ro.vehicleId);
      return (
        ro.roNumber.toLowerCase().includes(q) ||
        vehicle?.chassis.toLowerCase().includes(q) ||
        vehicle?.plateNumber.toLowerCase().includes(q) ||
        customer?.firstName.toLowerCase().includes(q) ||
        customer?.secondName.toLowerCase().includes(q) ||
        customer?.mobile.includes(q)
      );
    });
    return filtered.map(mapRepairOrder);
  }

  async getDetail(branchId: BranchIdFilter, id: string) {
    const ro = await this.prisma.repairOrder.findFirst({
      where: { id, branchId, ...notDeleted },
      include: roInclude,
    });
    if (!ro) throw new NotFoundException('Repair order not found');

    const customer = await this.prisma.customer.findUnique({
      where: { id: ro.customerId },
    });
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: ro.vehicleId },
    });
    const history = await this.prisma.repairOrder.findMany({
      where: { branchId, vehicleId: ro.vehicleId, NOT: { id: ro.id } },
      include: roInclude,
      orderBy: { createdAt: 'desc' },
    });
    const openWip = await this.prisma.repairOrder.findMany({
      where: {
        branchId,
        vehicleId: ro.vehicleId,
        status: { not: JobCardStatus.DELIVERED },
        NOT: { id: ro.id },
      },
      include: roInclude,
    });

    const duplicateWarnings = buildDuplicateWarnings(ro, history);
    const linkedInvoices = await this.prisma.invoice.findMany({
      where: { branchId, repairOrderId: ro.id, status: { not: InvoiceStatus.VOID } },
      select: { id: true, status: true, invoiceNumber: true, paidAmount: true, totalAmount: true },
    });

    return {
      repairOrder: mapRepairOrder(ro),
      customer: customer ? mapCustomer(customer) : null,
      vehicle: vehicle ? mapVehicle(vehicle) : null,
      history: history.map(mapRepairOrder),
      openWip: openWip.map(mapRepairOrder),
      duplicateWarnings,
      linkedInvoices: linkedInvoices.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        status: inv.status.toLowerCase(),
        paidAmount: inv.paidAmount,
        totalAmount: inv.totalAmount,
      })),
    };
  }

  async issueGatePass(branchId: BranchIdFilter, id: string, issuer: RequestUser, notes?: string) {
    const ro = await this.prisma.repairOrder.findFirst({
      where: { id, branchId },
    });
    if (!ro) throw new NotFoundException('Repair order not found');

    const updated = await this.prisma.repairOrder.update({
      where: { id },
      data: {
        gatePassIssuedAt: new Date(),
        gatePassIssuedBy: issuer.name,
        internalNotes: notes
          ? ro.internalNotes
            ? `${ro.internalNotes}\n[Gate pass] ${notes}`
            : `[Gate pass] ${notes}`
          : ro.internalNotes,
      },
      include: roInclude,
    });

    return {
      repairOrder: mapRepairOrder(updated),
      issuedAt: updated.gatePassIssuedAt!.toISOString(),
      issuedBy: updated.gatePassIssuedBy!,
    };
  }

  async create(branchId: string, dto: CreateRepairOrderDto, creator: RequestUser) {
    const openWip = await this.prisma.repairOrder.findMany({
      where: {
        branchId,
        vehicleId: dto.vehicleId,
        status: { not: JobCardStatus.DELIVERED },
      },
      include: roInclude,
    });

    const count = await this.prisma.repairOrder.count({ where: { branchId } });
    const roNumber = `RO-2026-${String(880 + count + 1).padStart(4, '0')}`;
    const status = dto.status
      ? enumFromApi<JobCardStatus>(dto.status, Object.values(JobCardStatus))
      : JobCardStatus.NOT_STARTED;

    const ro = await this.prisma.repairOrder.create({
      data: {
        branchId,
        roNumber,
        customerId: dto.customerId,
        vehicleId: dto.vehicleId,
        bookingId: dto.bookingId,
        paymentType: enumFromApi<PaymentType>(
          dto.paymentType,
          Object.values(PaymentType),
        ),
        customerWaiting: dto.customerWaiting ?? false,
        status,
        percentComplete: status === JobCardStatus.DELIVERED ? 100 : 0,
        creatorId: creator.id,
        creatorName: creator.name,
        advisorId: dto.advisorId,
        advisorName: dto.advisorName,
        discountPercent: dto.discountPercent ?? 0,
        complaints: dto.complaints ?? '',
        technicianIds: dto.technicianIds ?? [],
        serviceType: dto.serviceType ?? 'general',
        priority: dto.priority ?? 'normal',
        bayNumber: dto.bayNumber ?? '',
        odometerIn: dto.odometerIn,
        odometerOut: dto.odometerOut,
        fuelLevel: dto.fuelLevel ?? '',
        promisedDeliveryAt: dto.promisedDeliveryAt
          ? new Date(dto.promisedDeliveryAt)
          : undefined,
        internalNotes: dto.internalNotes ?? '',
        checkInNotes: dto.checkInNotes ?? '',
        isWarranty: dto.isWarranty ?? false,
        isBackJob: dto.isBackJob ?? false,
        serviceReminderMonths: dto.serviceReminderMonths,
        laborLines: dto.laborLines?.length
          ? { create: dto.laborLines.map((l) => ({ ...l, id: undefined })) }
          : undefined,
        partLines: dto.partLines?.length
          ? { create: dto.partLines.map((p) => ({ ...p, id: undefined })) }
          : undefined,
      },
      include: roInclude,
    });

    if (dto.technicianIds?.length) {
      await this.syncTechnicians(branchId, ro.id, dto.technicianIds);
    }

    this.realtime.emitJobStatus(branchId, mapRepairOrder(ro));

    return {
      repairOrder: mapRepairOrder(ro),
      wipWarnings: openWip.map(mapRepairOrder),
    };
  }

  async update(branchId: BranchIdFilter, id: string, dto: UpdateRepairOrderDto) {
    const existing = await this.prisma.repairOrder.findFirst({
      where: { id, branchId },
    });
    if (!existing) throw new NotFoundException('Repair order not found');

    const data: Prisma.RepairOrderUpdateInput = {
      paymentType: dto.paymentType
        ? enumFromApi<PaymentType>(dto.paymentType, Object.values(PaymentType))
        : undefined,
      customerWaiting: dto.customerWaiting,
      status: dto.status
        ? enumFromApi<JobCardStatus>(dto.status, Object.values(JobCardStatus))
        : undefined,
      advisorId: dto.advisorId,
      advisorName: dto.advisorName,
      discountPercent: dto.discountPercent,
      complaints: dto.complaints,
      technicianIds: dto.technicianIds,
      serviceType: dto.serviceType,
      priority: dto.priority,
      bayNumber: dto.bayNumber,
      odometerIn: dto.odometerIn,
      odometerOut: dto.odometerOut,
      fuelLevel: dto.fuelLevel,
      promisedDeliveryAt: dto.promisedDeliveryAt
        ? new Date(dto.promisedDeliveryAt)
        : undefined,
      internalNotes: dto.internalNotes,
      checkInNotes: dto.checkInNotes,
      isWarranty: dto.isWarranty,
      isBackJob: dto.isBackJob,
      serviceReminderMonths: dto.serviceReminderMonths,
    };

    if (dto.laborLines) {
      await this.prisma.laborLine.deleteMany({ where: { repairOrderId: id } });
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
      await this.prisma.partLine.deleteMany({ where: { repairOrderId: id } });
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

    const ro = await this.prisma.repairOrder.update({
      where: { id },
      data,
      include: roInclude,
    });

    if (dto.technicianIds) {
      await this.syncTechnicians(existing.branchId, id, dto.technicianIds);
    }

    this.realtime.emitJobStatus(existing.branchId, mapRepairOrder(ro));
    return mapRepairOrder(ro);
  }

  async updateStatus(
    branchId: BranchIdFilter,
    tenantId: string,
    id: string,
    dto: UpdateJobStatusDto,
  ) {
    const existing = await this.prisma.repairOrder.findFirst({
      where: { id, branchId },
    });
    if (!existing) throw new NotFoundException('Repair order not found');

    const status = enumFromApi<JobCardStatus>(
      dto.status,
      Object.values(JobCardStatus),
    );
    const percent =
      dto.percentComplete ??
      (status === JobCardStatus.NOT_STARTED
        ? 0
        : status === JobCardStatus.ONGOING
          ? 40
          : status === JobCardStatus.WAITING_FOR_PARTS
            ? 35
            : status === JobCardStatus.WAITING_FOR_APPROVAL
              ? 70
              : status === JobCardStatus.READY_FOR_DELIVERY
                ? 100
                : 100);

    const note = dto.note?.trim();
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const noteLine = note
      ? `[${stamp} · ${status.toLowerCase().replace(/_/g, ' ')}] ${note}`
      : '';

    const ro = await this.prisma.repairOrder.update({
      where: { id },
      data: {
        status,
        percentComplete: percent,
        ...(dto.odometerOut != null ? { odometerOut: dto.odometerOut } : {}),
        ...(noteLine
          ? {
              internalNotes: existing.internalNotes
                ? `${existing.internalNotes}\n${noteLine}`
                : noteLine,
            }
          : {}),
      },
      include: roInclude,
    });
    this.realtime.emitJobStatus(existing.branchId, mapRepairOrder(ro));

    // Auto-generate invoice + email customer when job is ready / delivered
    let billing:
      | Awaited<ReturnType<AccountingService['ensureInvoiceOnCompletion']>>
      | undefined;
    try {
      billing = await this.accounting.ensureInvoiceOnCompletion({
        branchId: existing.branchId,
        tenantId,
        repairOrderId: id,
        status,
      });
    } catch {
      billing = undefined;
    }

    return {
      ...mapRepairOrder(ro),
      billing,
    };
  }

  async remove(branchId: BranchIdFilter, id: string) {
    const existing = await this.prisma.repairOrder.findFirst({
      where: { id, branchId, ...notDeleted },
      include: roInclude,
    });
    if (!existing) throw new NotFoundException('Repair order not found');
    if (existing.status === JobCardStatus.DELIVERED) {
      throw new BadRequestException('Delivered repair orders cannot be deleted');
    }
    const posted = await this.prisma.invoice.count({
      where: {
        branchId,
        repairOrderId: id,
        status: { in: [InvoiceStatus.POSTED, InvoiceStatus.PAID] },
      },
    });
    if (posted > 0) {
      throw new BadRequestException(
        'Repair orders with posted invoices cannot be deleted',
      );
    }
    const row = await this.prisma.repairOrder.update({
      where: { id },
      data: { deletedAt: new Date() },
      include: roInclude,
    });
    await this.syncTechnicians(branchId, id, []);
    return mapRepairOrder(row);
  }

  private async syncTechnicians(
    branchId: BranchIdFilter,
    roId: string,
    technicianIds: string[],
  ) {
    const techs = await this.prisma.technician.findMany({ where: { branchId } });
    for (const t of techs) {
      if (technicianIds.includes(t.id)) {
        await this.prisma.technician.update({
          where: { id: t.id },
          data: { status: TechnicianStatus.WORKING, currentRoId: roId },
        });
      } else if (t.currentRoId === roId) {
        await this.prisma.technician.update({
          where: { id: t.id },
          data: { status: TechnicianStatus.IDLE, currentRoId: null },
        });
      }
    }
  }
}
