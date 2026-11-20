import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { BranchIdFilter } from '../common/workshop-scope';
import {
  PurchaseOrderStatus,
  SupplierType,
} from '@prisma/client';
import { enumFromApi, enumToApi, isoDate } from '../common/enum.util';
import { notDeleted } from '../common/soft-delete.util';
import { mapSparePart } from '../common/workshop.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CreatePartDto } from './dto/create-part.dto';
import { UpdatePartDto } from './dto/update-part.dto';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { IssuePartDto } from './dto/issue-part.dto';

@Injectable()
export class PartsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async listParts(branchId: BranchIdFilter) {
    const rows = await this.prisma.sparePart.findMany({
      where: { branchId, ...notDeleted },
      orderBy: { partNumber: 'asc' },
    });
    return rows.map(mapSparePart);
  }

  async getPart(branchId: BranchIdFilter, id: string) {
    const row = await this.prisma.sparePart.findFirst({
      where: { id, branchId, ...notDeleted },
    });
    if (!row) throw new NotFoundException('Part not found');
    return mapSparePart(row);
  }

  async createPart(branchId: string, dto: CreatePartDto) {
    const selling =
      dto.sellingPrice ??
      dto.purchasePrice * (1 + (dto.profitPercent ?? 0) / 100) +
        (dto.profitAmount ?? 0);
    const row = await this.prisma.sparePart.create({
      data: {
        branchId,
        name: dto.name,
        description: dto.description ?? '',
        partNumber: dto.partNumber,
        purchasePrice: dto.purchasePrice,
        profitPercent: dto.profitPercent ?? 0,
        profitAmount: dto.profitAmount ?? 0,
        sellingPrice: selling,
        supplierId: dto.supplierId,
        minReorderQty: dto.minReorderQty ?? 0,
        quantity: dto.quantity ?? 0,
        location: dto.location ?? 'STORE',
        category: dto.category ?? '',
        brand: dto.brand ?? '',
        barcode: dto.barcode ?? '',
        unit: dto.unit ?? 'PCS',
        taxRate: dto.taxRate ?? 0,
        binLocation: dto.binLocation ?? '',
        serialTracked: dto.serialTracked ?? false,
        batchTracked: dto.batchTracked ?? false,
        maxStock: dto.maxStock,
      },
    });
    return mapSparePart(row);
  }

  async updatePart(branchId: BranchIdFilter, id: string, dto: UpdatePartDto) {
    const existing = await this.prisma.sparePart.findFirst({
      where: { id, branchId },
    });
    if (!existing) throw new NotFoundException('Part not found');
    const row = await this.prisma.sparePart.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        partNumber: dto.partNumber,
        purchasePrice: dto.purchasePrice,
        profitPercent: dto.profitPercent,
        profitAmount: dto.profitAmount,
        sellingPrice: dto.sellingPrice,
        supplierId: dto.supplierId,
        minReorderQty: dto.minReorderQty,
        quantity: dto.quantity,
        location: dto.location,
        category: dto.category,
        brand: dto.brand,
        barcode: dto.barcode,
        unit: dto.unit,
        taxRate: dto.taxRate,
        binLocation: dto.binLocation,
        serialTracked: dto.serialTracked,
        batchTracked: dto.batchTracked,
        maxStock: dto.maxStock,
      },
    });
    return mapSparePart(row);
  }

  async removePart(branchId: BranchIdFilter, id: string) {
    const existing = await this.prisma.sparePart.findFirst({
      where: { id, branchId, ...notDeleted },
    });
    if (!existing) throw new NotFoundException('Part not found');
    const row = await this.prisma.sparePart.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return mapSparePart(row);
  }

  async listSuppliers(branchId: BranchIdFilter) {
    const rows = await this.prisma.supplier.findMany({
      where: { branchId, ...notDeleted },
      orderBy: { name: 'asc' },
    });
    return rows.map((s) => this.mapSupplier(s));
  }

  async getSupplier(branchId: BranchIdFilter, id: string) {
    const row = await this.prisma.supplier.findFirst({
      where: { id, branchId, ...notDeleted },
    });
    if (!row) throw new NotFoundException('Supplier not found');
    return this.mapSupplier(row);
  }

  async updateSupplier(branchId: BranchIdFilter, id: string, dto: UpdateSupplierDto) {
    await this.getSupplier(branchId, id);
    const row = await this.prisma.supplier.update({
      where: { id },
      data: {
        name: dto.name,
        type: dto.type
          ? enumFromApi<SupplierType>(dto.type, Object.values(SupplierType))
          : undefined,
        creditLimit: dto.creditLimit,
        pendingAmount: dto.pendingAmount,
        phone: dto.phone,
        email: dto.email,
        contactPerson: dto.contactPerson,
        address: dto.address,
        taxNumber: dto.taxNumber,
        paymentTermsDays: dto.paymentTermsDays,
        notes: dto.notes,
      },
    });
    return this.mapSupplier(row);
  }

  async createSupplier(branchId: string, dto: CreateSupplierDto) {
    const row = await this.prisma.supplier.create({
      data: {
        branchId,
        name: dto.name,
        type: dto.type
          ? enumFromApi<SupplierType>(dto.type, Object.values(SupplierType))
          : SupplierType.CASH,
        creditLimit: dto.creditLimit ?? 0,
        pendingAmount: dto.pendingAmount ?? 0,
        phone: dto.phone ?? '',
        email: dto.email ?? '',
        contactPerson: dto.contactPerson ?? '',
        address: dto.address ?? '',
        taxNumber: dto.taxNumber ?? '',
        paymentTermsDays: dto.paymentTermsDays ?? 0,
        notes: dto.notes ?? '',
      },
    });
    return this.mapSupplier(row);
  }

  async removeSupplier(branchId: BranchIdFilter, id: string) {
    const existing = await this.prisma.supplier.findFirst({
      where: { id, branchId, ...notDeleted },
    });
    if (!existing) throw new NotFoundException('Supplier not found');
    const row = await this.prisma.supplier.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return this.mapSupplier(row);
  }

  async listPurchaseOrders(branchId: BranchIdFilter) {
    const rows = await this.prisma.purchaseOrder.findMany({
      where: { branchId, status: { not: PurchaseOrderStatus.CANCELLED } },
      include: { lines: { include: { sparePart: true } }, supplier: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((po) => this.mapPo(po));
  }

  async createPurchaseOrder(branchId: string, dto: CreatePurchaseOrderDto) {
    const count = await this.prisma.purchaseOrder.count({ where: { branchId } });
    const poNumber = `PO-2026-${String(100 + count + 1).padStart(4, '0')}`;
    const totalAmount = dto.lines.reduce(
      (s, l) => s + l.qtyOrdered * l.unitCost,
      0,
    );
    const row = await this.prisma.purchaseOrder.create({
      data: {
        branchId,
        poNumber,
        supplierId: dto.supplierId,
        status: PurchaseOrderStatus.ORDERED,
        notes: dto.notes ?? '',
        totalAmount,
        expectedDate: dto.expectedDate ? new Date(dto.expectedDate) : undefined,
        taxAmount: dto.taxAmount ?? 0,
        currency: dto.currency ?? 'SAR',
        lines: {
          create: dto.lines.map((l) => ({
            sparePartId: l.sparePartId,
            qtyOrdered: l.qtyOrdered,
            unitCost: l.unitCost,
            amount: l.qtyOrdered * l.unitCost,
          })),
        },
      },
      include: { lines: { include: { sparePart: true } }, supplier: true },
    });
    return this.mapPo(row);
  }

  async receivePurchaseOrder(branchId: BranchIdFilter, id: string) {
    const po = await this.prisma.purchaseOrder.findFirst({
      where: { id, branchId },
      include: { lines: true },
    });
    if (!po) throw new NotFoundException('Purchase order not found');

    await this.prisma.$transaction(async (tx) => {
      for (const line of po.lines) {
        const qty = line.qtyOrdered - line.qtyReceived;
        if (qty <= 0) continue;
        await tx.purchaseOrderLine.update({
          where: { id: line.id },
          data: { qtyReceived: line.qtyOrdered },
        });
        const part = await tx.sparePart.update({
          where: { id: line.sparePartId },
          data: { quantity: { increment: qty } },
        });
        if (part.quantity <= part.minReorderQty) {
          this.realtime.emitInventoryAlert(po.branchId, {
            partId: part.id,
            partNumber: part.partNumber,
            quantity: part.quantity,
            minReorderQty: part.minReorderQty,
          });
        }
      }
      await tx.purchaseOrder.update({
        where: { id },
        data: { status: PurchaseOrderStatus.RECEIVED },
      });
    });

    const updated = await this.prisma.purchaseOrder.findUniqueOrThrow({
      where: { id },
      include: { lines: { include: { sparePart: true } }, supplier: true },
    });
    return this.mapPo(updated);
  }

  async removePurchaseOrder(branchId: BranchIdFilter, id: string) {
    const po = await this.prisma.purchaseOrder.findFirst({
      where: { id, branchId, status: { not: PurchaseOrderStatus.CANCELLED } },
    });
    if (!po) throw new NotFoundException('Purchase order not found');
    if (
      po.status === PurchaseOrderStatus.RECEIVED ||
      po.status === PurchaseOrderStatus.PARTIAL
    ) {
      throw new BadRequestException(
        'Received or partially received purchase orders cannot be cancelled',
      );
    }
    const updated = await this.prisma.purchaseOrder.update({
      where: { id },
      data: { status: PurchaseOrderStatus.CANCELLED },
      include: { lines: { include: { sparePart: true } }, supplier: true },
    });
    return this.mapPo(updated);
  }

  async issuePart(branchId: BranchIdFilter, dto: IssuePartDto) {
    const ro = await this.prisma.repairOrder.findFirst({
      where: { id: dto.repairOrderId, branchId },
    });
    if (!ro) throw new NotFoundException('Repair order not found');

    let sparePartId = dto.sparePartId;
    if (dto.fromInventory) {
      if (!sparePartId) {
        const part = await this.prisma.sparePart.findFirst({
          where: { branchId, partNumber: dto.partNumber },
        });
        if (!part) throw new BadRequestException('Part not in inventory');
        sparePartId = part.id;
      }
      const part = await this.prisma.sparePart.findUniqueOrThrow({
        where: { id: sparePartId },
      });
      if (part.quantity < dto.qty) {
        throw new BadRequestException('Insufficient stock');
      }
      await this.prisma.sparePart.update({
        where: { id: part.id },
        data: { quantity: { decrement: dto.qty } },
      });
      const updated = await this.prisma.sparePart.findUniqueOrThrow({
        where: { id: part.id },
      });
      if (updated.quantity <= updated.minReorderQty) {
        this.realtime.emitInventoryAlert(ro.branchId, {
          partId: updated.id,
          partNumber: updated.partNumber,
          quantity: updated.quantity,
          minReorderQty: updated.minReorderQty,
        });
      }
    }

    const issue = await this.prisma.partsIssue.create({
      data: {
        branchId: ro.branchId,
        repairOrderId: dto.repairOrderId,
        sparePartId: sparePartId ?? null,
        partNumber: dto.partNumber,
        partName: dto.partName,
        qty: dto.qty,
        unitCost: dto.unitCost,
        fromInventory: dto.fromInventory ?? true,
      },
    });

    await this.prisma.partLine.create({
      data: {
        repairOrderId: dto.repairOrderId,
        sparePartId: sparePartId ?? null,
        partNumber: dto.partNumber,
        partName: dto.partName,
        qty: dto.qty,
        unitPrice: dto.unitCost,
        amount: dto.qty * dto.unitCost,
      },
    });

    let lowStockWarning: string | undefined;
    if (dto.fromInventory !== false && sparePartId) {
      const stock = await this.prisma.sparePart.findUnique({
        where: { id: sparePartId },
      });
      if (stock && stock.quantity <= stock.minReorderQty) {
        lowStockWarning = `Low stock: ${stock.partNumber} (${stock.name}) has ${stock.quantity} left (min ${stock.minReorderQty})`;
      }
    }

    return {
      id: issue.id,
      repairOrderId: issue.repairOrderId,
      partNumber: issue.partNumber,
      partName: issue.partName,
      qty: issue.qty,
      unitCost: issue.unitCost,
      fromInventory: issue.fromInventory,
      createdAt: isoDate(issue.createdAt),
      lowStockWarning,
    };
  }

  private mapSupplier(s: {
    id: string;
    name: string;
    type: SupplierType;
    creditLimit: number;
    pendingAmount: number;
    phone: string;
    email: string;
    contactPerson: string;
    address: string;
    taxNumber: string;
    paymentTermsDays: number;
    notes: string;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: s.id,
      name: s.name,
      type: enumToApi(s.type),
      creditLimit: s.creditLimit,
      pendingAmount: s.pendingAmount,
      phone: s.phone,
      email: s.email,
      contactPerson: s.contactPerson,
      address: s.address,
      taxNumber: s.taxNumber,
      paymentTermsDays: s.paymentTermsDays,
      notes: s.notes,
      createdAt: isoDate(s.createdAt),
      updatedAt: isoDate(s.updatedAt),
    };
  }

  private mapPo(po: {
    id: string;
    poNumber: string;
    supplierId: string;
    status: PurchaseOrderStatus;
    notes: string;
    totalAmount: number;
    expectedDate: Date | null;
    taxAmount: number;
    currency: string;
    createdAt: Date;
    updatedAt: Date;
    supplier: { name: string };
    lines: Array<{
      id: string;
      sparePartId: string;
      qtyOrdered: number;
      qtyReceived: number;
      unitCost: number;
      amount: number;
      sparePart: { partNumber: string; name: string };
    }>;
  }) {
    return {
      id: po.id,
      poNumber: po.poNumber,
      supplierId: po.supplierId,
      supplierName: po.supplier.name,
      status: enumToApi(po.status),
      notes: po.notes,
      totalAmount: po.totalAmount,
      expectedDate: po.expectedDate ? isoDate(po.expectedDate) : undefined,
      taxAmount: po.taxAmount,
      currency: po.currency,
      lines: po.lines.map((l) => ({
        id: l.id,
        sparePartId: l.sparePartId,
        partNumber: l.sparePart.partNumber,
        partName: l.sparePart.name,
        qtyOrdered: l.qtyOrdered,
        qtyReceived: l.qtyReceived,
        unitCost: l.unitCost,
        amount: l.amount,
      })),
      createdAt: isoDate(po.createdAt),
      updatedAt: isoDate(po.updatedAt),
    };
  }
}
