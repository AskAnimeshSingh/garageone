import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus, PaymentMethod } from '@prisma/client';
import { enumFromApi, enumToApi, isoDate } from '../common/enum.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { CreatePaymentDto } from './dto/create-payment.dto';

@Injectable()
export class AccountingService {
  constructor(private readonly prisma: PrismaService) {}

  async listInvoices(branchId: string) {
    const rows = await this.prisma.invoice.findMany({
      where: { branchId },
      include: { payments: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((inv) => this.mapInvoice(inv));
  }

  async createInvoiceFromRepairOrder(branchId: string, repairOrderId: string) {
    const ro = await this.prisma.repairOrder.findFirst({
      where: { id: repairOrderId, branchId },
      include: { laborLines: true, partLines: true },
    });
    if (!ro) throw new NotFoundException('Repair order not found');

    const existing = await this.prisma.invoice.findFirst({
      where: {
        branchId,
        repairOrderId,
        status: { not: InvoiceStatus.VOID },
      },
    });
    if (existing) {
      throw new BadRequestException(
        `Invoice ${existing.invoiceNumber} already exists for this repair order`,
      );
    }

    const laborTotal = ro.laborLines.reduce((s, l) => s + l.amount, 0);
    const partsTotal = ro.partLines.reduce((s, p) => s + p.amount, 0);
    const subtotal = laborTotal + partsTotal;
    const discountAmount = subtotal * (ro.discountPercent / 100);
    const taxable = subtotal - discountAmount;
    const taxRate = 15;
    const taxAmount = taxable * (taxRate / 100);
    const totalAmount = taxable + taxAmount;

    const count = await this.prisma.invoice.count({ where: { branchId } });
    const invoiceNumber = `INV-2026-${String(500 + count + 1).padStart(4, '0')}`;

    const row = await this.prisma.invoice.create({
      data: {
        branchId,
        invoiceNumber,
        customerId: ro.customerId,
        repairOrderId: ro.id,
        status: InvoiceStatus.POSTED,
        laborTotal,
        partsTotal,
        taxAmount,
        discountAmount,
        totalAmount,
        paidAmount: 0,
        notes: `From repair order ${ro.roNumber}`,
        invoiceType: 'service',
        taxRate,
      },
      include: { payments: true },
    });

    await this.prisma.ledgerEntry.create({
      data: {
        branchId,
        accountCode: '4000',
        accountName: 'Service Revenue',
        debit: 0,
        credit: totalAmount,
        memo: `Invoice ${invoiceNumber} from ${ro.roNumber}`,
        refType: 'invoice',
        refId: row.id,
      },
    });

    return this.mapInvoice(row);
  }

  async createInvoice(branchId: string, dto: CreateInvoiceDto) {
    const count = await this.prisma.invoice.count({ where: { branchId } });
    const invoiceNumber = `INV-2026-${String(500 + count + 1).padStart(4, '0')}`;
    const totalAmount =
      (dto.laborTotal ?? 0) +
      (dto.partsTotal ?? 0) +
      (dto.taxAmount ?? 0) -
      (dto.discountAmount ?? 0);
    const row = await this.prisma.invoice.create({
      data: {
        branchId,
        invoiceNumber,
        customerId: dto.customerId,
        repairOrderId: dto.repairOrderId,
        status: InvoiceStatus.DRAFT,
        laborTotal: dto.laborTotal ?? 0,
        partsTotal: dto.partsTotal ?? 0,
        taxAmount: dto.taxAmount ?? 0,
        discountAmount: dto.discountAmount ?? 0,
        totalAmount,
        paidAmount: 0,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        notes: dto.notes ?? '',
        invoiceType: dto.invoiceType ?? 'service',
        taxRate: dto.taxRate ?? 15,
      },
      include: { payments: true },
    });
    return this.mapInvoice(row);
  }

  async addPayment(branchId: string, invoiceId: string, dto: CreatePaymentDto) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, branchId },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.payment.create({
        data: {
          invoiceId,
          amount: dto.amount,
          method: enumFromApi<PaymentMethod>(
            dto.method,
            Object.values(PaymentMethod),
          ),
          reference: dto.reference ?? '',
        },
      });
      const paidAmount = invoice.paidAmount + dto.amount;
      let status = invoice.status;
      if (paidAmount >= invoice.totalAmount) status = InvoiceStatus.PAID;
      else if (paidAmount > 0) status = InvoiceStatus.PARTIAL;
      const updated = await tx.invoice.update({
        where: { id: invoiceId },
        data: { paidAmount, status },
        include: { payments: true },
      });
      await tx.ledgerEntry.create({
        data: {
          branchId,
          accountCode: '1000',
          accountName: 'Cash',
          debit: dto.amount,
          credit: 0,
          memo: `Payment ${updated.invoiceNumber}`,
          refType: 'payment',
          refId: invoiceId,
        },
      });
      return updated;
    });

    return this.mapInvoice(result);
  }

  async ledger(branchId: string) {
    const rows = await this.prisma.ledgerEntry.findMany({
      where: { branchId },
      orderBy: { postedAt: 'desc' },
    });
    return rows.map((e) => ({
      id: e.id,
      accountCode: e.accountCode,
      accountName: e.accountName,
      debit: e.debit,
      credit: e.credit,
      memo: e.memo,
      refType: e.refType,
      refId: e.refId,
      postedAt: isoDate(e.postedAt),
    }));
  }

  async summary(branchId: string) {
    const invoices = await this.prisma.invoice.findMany({ where: { branchId } });
    const ledger = await this.prisma.ledgerEntry.findMany({ where: { branchId } });
    const revenue = invoices.reduce((s, i) => s + i.totalAmount, 0);
    const collected = invoices.reduce((s, i) => s + i.paidAmount, 0);
    const outstanding = revenue - collected;
    const debits = ledger.reduce((s, e) => s + e.debit, 0);
    const credits = ledger.reduce((s, e) => s + e.credit, 0);
    return {
      revenue,
      collected,
      outstanding,
      ledgerDebits: debits,
      ledgerCredits: credits,
      invoiceCount: invoices.length,
    };
  }

  private mapInvoice(
    inv: {
      id: string;
      invoiceNumber: string;
      customerId: string;
      repairOrderId: string | null;
      status: InvoiceStatus;
      laborTotal: number;
      partsTotal: number;
      taxAmount: number;
      discountAmount: number;
      totalAmount: number;
      paidAmount: number;
      dueDate: Date | null;
      notes: string;
      invoiceType: string;
      taxRate: number;
      createdAt: Date;
      updatedAt: Date;
      payments: Array<{
        id: string;
        amount: number;
        method: PaymentMethod;
        reference: string;
        receivedAt: Date;
      }>;
    },
  ) {
    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customerId: inv.customerId,
      repairOrderId: inv.repairOrderId ?? undefined,
      status: enumToApi(inv.status),
      laborTotal: inv.laborTotal,
      partsTotal: inv.partsTotal,
      taxAmount: inv.taxAmount,
      discountAmount: inv.discountAmount,
      totalAmount: inv.totalAmount,
      paidAmount: inv.paidAmount,
      dueDate: inv.dueDate ? isoDate(inv.dueDate) : undefined,
      notes: inv.notes,
      invoiceType: inv.invoiceType,
      taxRate: inv.taxRate,
      payments: inv.payments.map((p) => ({
        id: p.id,
        amount: p.amount,
        method: enumToApi(p.method),
        reference: p.reference,
        receivedAt: isoDate(p.receivedAt),
      })),
      createdAt: isoDate(inv.createdAt),
      updatedAt: isoDate(inv.updatedAt),
    };
  }
}
