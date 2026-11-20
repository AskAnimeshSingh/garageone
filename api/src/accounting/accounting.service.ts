import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { BranchIdFilter } from '../common/workshop-scope';
import {
  InvoiceStatus,
  JobCardStatus,
  PaymentMethod,
  PaymentType,
} from '@prisma/client';
import { enumFromApi, enumToApi, isoDate } from '../common/enum.util';
import { PrismaService } from '../prisma/prisma.service';
import { SystemService } from '../system/system.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { buildInvoiceEmail } from './invoice-email.template';

const invoiceInclude = {
  payments: true,
  customer: true,
  repairOrder: {
    include: {
      laborLines: true,
      partLines: true,
      vehicle: true,
    },
  },
} as const;

@Injectable()
export class AccountingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly system: SystemService,
  ) {}

  async listInvoices(branchId: BranchIdFilter) {
    const rows = await this.prisma.invoice.findMany({
      where: { branchId },
      include: invoiceInclude,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((inv) => this.mapInvoice(inv));
  }

  async getInvoice(branchId: BranchIdFilter, id: string) {
    const row = await this.prisma.invoice.findFirst({
      where: { id, branchId },
      include: invoiceInclude,
    });
    if (!row) throw new NotFoundException('Invoice not found');
    return this.mapInvoice(row, true);
  }

  async createInvoiceFromRepairOrder(
    branchId: BranchIdFilter,
    repairOrderId: string,
    opts?: { autoEmail?: boolean; tenantId?: string },
  ) {
    const existing = await this.prisma.invoice.findFirst({
      where: {
        branchId,
        repairOrderId,
        status: { not: InvoiceStatus.VOID },
      },
      include: invoiceInclude,
    });
    if (existing) {
      throw new BadRequestException(
        `Invoice ${existing.invoiceNumber} already exists for this repair order`,
      );
    }

    const created = await this.buildInvoiceFromRo(branchId, repairOrderId);
    if (opts?.autoEmail && opts.tenantId) {
      try {
        await this.emailInvoice(branchId, created.id, opts.tenantId);
      } catch {
        // Email failure should not block invoice creation
      }
      return this.getInvoice(branchId, created.id);
    }
    return created;
  }

  /**
   * Idempotent: create invoice when RO becomes ready/delivered, then email.
   * Returns null when skipped (internal/back-job or already invoiced path handled).
   */
  async ensureInvoiceOnCompletion(input: {
    branchId: BranchIdFilter;
    tenantId: string;
    repairOrderId: string;
    status: JobCardStatus;
  }) {
    if (
      input.status !== JobCardStatus.READY_FOR_DELIVERY &&
      input.status !== JobCardStatus.DELIVERED
    ) {
      return null;
    }

    const ro = await this.prisma.repairOrder.findFirst({
      where: { id: input.repairOrderId, branchId: input.branchId },
    });
    if (!ro) return null;
    if (
      ro.paymentType === PaymentType.INTERNAL ||
      ro.paymentType === PaymentType.BACK_JOB
    ) {
      return { skipped: true as const, reason: 'non_billable_payment_type' };
    }

    let invoice = await this.prisma.invoice.findFirst({
      where: {
        branchId: input.branchId,
        repairOrderId: input.repairOrderId,
        status: { not: InvoiceStatus.VOID },
      },
      include: invoiceInclude,
    });

    let created = false;
    if (!invoice) {
      const mapped = await this.buildInvoiceFromRo(
        input.branchId,
        input.repairOrderId,
      );
      invoice = await this.prisma.invoice.findFirstOrThrow({
        where: { id: mapped.id },
        include: invoiceInclude,
      });
      created = true;
    }

    let emailed = false;
    if (invoice.emailStatus !== 'sent') {
      try {
        await this.emailInvoice(input.branchId, invoice.id, input.tenantId);
        emailed = true;
      } catch {
        emailed = false;
      }
    }

    const fresh = await this.getInvoice(input.branchId, invoice.id);
    return { skipped: false as const, created, emailed, invoice: fresh };
  }

  private async buildInvoiceFromRo(branchId: BranchIdFilter, repairOrderId: string) {
    const ro = await this.prisma.repairOrder.findFirst({
      where: { id: repairOrderId, branchId },
      include: { laborLines: true, partLines: true },
    });
    if (!ro) throw new NotFoundException('Repair order not found');

    const laborTotal = ro.laborLines.reduce((s, l) => s + l.amount, 0);
    const partsTotal = ro.partLines.reduce((s, p) => s + p.amount, 0);
    const subtotal = laborTotal + partsTotal;
    const discountAmount = subtotal * (ro.discountPercent / 100);
    const taxable = subtotal - discountAmount;
    const taxRate = 15;
    const taxAmount = taxable * (taxRate / 100);
    const totalAmount = taxable + taxAmount;

    const writeBranch = ro.branchId;
    const count = await this.prisma.invoice.count({
      where: { branchId: writeBranch },
    });
    const invoiceNumber = `INV-2026-${String(500 + count + 1).padStart(4, '0')}`;
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7);

    const row = await this.prisma.invoice.create({
      data: {
        branchId: writeBranch,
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
        dueDate,
        notes: `From repair order ${ro.roNumber}`,
        invoiceType: 'service',
        taxRate,
      },
      include: invoiceInclude,
    });

    await this.prisma.ledgerEntry.create({
      data: {
        branchId: writeBranch,
        accountCode: '4000',
        accountName: 'Service Revenue',
        debit: 0,
        credit: totalAmount,
        memo: `Invoice ${invoiceNumber} from ${ro.roNumber}`,
        refType: 'invoice',
        refId: row.id,
      },
    });

    return this.mapInvoice(row, true);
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
      include: invoiceInclude,
    });
    return this.mapInvoice(row, true);
  }

  async emailInvoice(branchId: BranchIdFilter, invoiceId: string, tenantId: string) {
    const inv = await this.prisma.invoice.findFirst({
      where: { id: invoiceId, branchId },
      include: invoiceInclude,
    });
    if (!inv) throw new NotFoundException('Invoice not found');

    const email = inv.customer.email?.trim();
    if (!email) {
      await this.prisma.invoice.update({
        where: { id: inv.id },
        data: {
          emailStatus: 'skipped',
          emailError: 'Customer has no email on file',
          emailTo: '',
        },
      });
      throw new BadRequestException(
        'Customer has no email on file. Add an email on the customer profile first.',
      );
    }

    const customerName = [inv.customer.firstName, inv.customer.secondName]
      .filter(Boolean)
      .join(' ')
      .trim();
    const vehicle = inv.repairOrder?.vehicle;
    const vehicleLabel = vehicle
      ? [vehicle.manufacturer, vehicle.model, vehicle.year]
          .filter(Boolean)
          .join(' ')
      : undefined;

    const lines = [
      ...(inv.repairOrder?.laborLines ?? []).map((l) => ({
        kind: 'labor' as const,
        description: l.description,
        qty: l.hours || 1,
        unitPrice: l.rate,
        amount: l.amount,
      })),
      ...(inv.repairOrder?.partLines ?? []).map((p) => ({
        kind: 'part' as const,
        description: `${p.partNumber} — ${p.partName}`,
        qty: p.qty,
        unitPrice: p.unitPrice,
        amount: p.amount,
      })),
    ];

    const cfg = await this.prisma.systemConfig.findUnique({
      where: { tenantId },
    });
    const branding = await this.system.getBranding(tenantId);
    const mail = buildInvoiceEmail({
      appName: cfg?.appName || branding.appName || 'GarageOne',
      primaryColor: cfg?.primaryColor || branding.primaryColor || '#3075D4',
      currency: cfg?.currency || branding.currency || 'SAR',
      supportEmail: cfg?.supportEmail || branding.supportEmail || '',
      supportPhone: cfg?.supportPhone || branding.supportPhone || '',
      companyAddress: cfg?.companyAddress || '',
      invoiceNumber: inv.invoiceNumber,
      invoiceDate: isoDate(inv.createdAt),
      dueDate: inv.dueDate ? isoDate(inv.dueDate) : undefined,
      customerName: customerName || 'Valued customer',
      customerEmail: email,
      customerPhone: inv.customer.mobile || undefined,
      vehicleLabel,
      plateNumber: vehicle?.plateNumber || undefined,
      roNumber: inv.repairOrder?.roNumber,
      laborTotal: inv.laborTotal,
      partsTotal: inv.partsTotal,
      discountAmount: inv.discountAmount,
      taxRate: inv.taxRate,
      taxAmount: inv.taxAmount,
      totalAmount: inv.totalAmount,
      paidAmount: inv.paidAmount,
      lines,
      notes: inv.notes || undefined,
    });

    try {
      const result = await this.system.sendMail({
        tenantId,
        to: email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      });

      const updated = await this.prisma.invoice.update({
        where: { id: inv.id },
        data: {
          emailedAt: new Date(),
          emailTo: result.to,
          emailStatus: 'sent',
          emailError: '',
        },
        include: invoiceInclude,
      });
      return {
        ok: true as const,
        to: result.to,
        messageId: result.messageId,
        invoice: this.mapInvoice(updated, true),
        message: `Invoice emailed to ${result.to}`,
      };
    } catch (e) {
      const message =
        e instanceof Error ? e.message : 'Failed to send invoice email';
      await this.prisma.invoice.update({
        where: { id: inv.id },
        data: {
          emailTo: email,
          emailStatus: 'failed',
          emailError: message.slice(0, 500),
        },
      });
      throw e instanceof BadRequestException
        ? e
        : new BadRequestException(message);
    }
  }

  async addPayment(branchId: BranchIdFilter, invoiceId: string, dto: CreatePaymentDto) {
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
        include: invoiceInclude,
      });
      await tx.ledgerEntry.create({
        data: {
          branchId: invoice.branchId,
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

    return this.mapInvoice(result, true);
  }

  async ledger(branchId: BranchIdFilter) {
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

  async summary(branchId: BranchIdFilter) {
    const invoices = await this.prisma.invoice.findMany({ where: { branchId } });
    const ledger = await this.prisma.ledgerEntry.findMany({
      where: { branchId },
    });
    const revenue = invoices.reduce((s, i) => s + i.totalAmount, 0);
    const collected = invoices.reduce((s, i) => s + i.paidAmount, 0);
    const outstanding = revenue - collected;
    const debits = ledger.reduce((s, e) => s + e.debit, 0);
    const credits = ledger.reduce((s, e) => s + e.credit, 0);
    const emailed = invoices.filter((i) => i.emailStatus === 'sent').length;
    return {
      revenue,
      collected,
      outstanding,
      ledgerDebits: debits,
      ledgerCredits: credits,
      invoiceCount: invoices.length,
      emailedCount: emailed,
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
      emailedAt: Date | null;
      emailTo: string;
      emailStatus: string;
      emailError: string;
      createdAt: Date;
      updatedAt: Date;
      payments: Array<{
        id: string;
        amount: number;
        method: PaymentMethod;
        reference: string;
        receivedAt: Date;
      }>;
      customer?: {
        firstName: string;
        secondName: string;
        email: string;
        mobile: string;
        customerNumber: string;
      };
      repairOrder?: {
        roNumber: string;
        laborLines: Array<{
          description: string;
          hours: number;
          rate: number;
          amount: number;
        }>;
        partLines: Array<{
          partNumber: string;
          partName: string;
          qty: number;
          unitPrice: number;
          amount: number;
        }>;
        vehicle?: {
          manufacturer: string;
          model: string;
          year: number;
          plateNumber: string;
        } | null;
      } | null;
    },
    detailed = false,
  ) {
    const customerName = inv.customer
      ? [inv.customer.firstName, inv.customer.secondName]
          .filter(Boolean)
          .join(' ')
      : undefined;
    const vehicle = inv.repairOrder?.vehicle;
    const lines = detailed
      ? [
          ...(inv.repairOrder?.laborLines ?? []).map((l) => ({
            kind: 'labor' as const,
            description: l.description,
            qty: l.hours || 1,
            unitPrice: l.rate,
            amount: l.amount,
          })),
          ...(inv.repairOrder?.partLines ?? []).map((p) => ({
            kind: 'part' as const,
            description: `${p.partNumber} — ${p.partName}`,
            qty: p.qty,
            unitPrice: p.unitPrice,
            amount: p.amount,
          })),
        ]
      : undefined;

    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customerId: inv.customerId,
      customerName,
      customerEmail: inv.customer?.email || '',
      customerMobile: inv.customer?.mobile || '',
      customerNumber: inv.customer?.customerNumber || '',
      repairOrderId: inv.repairOrderId ?? undefined,
      roNumber: inv.repairOrder?.roNumber,
      vehicleLabel: vehicle
        ? [vehicle.manufacturer, vehicle.model, vehicle.year]
            .filter(Boolean)
            .join(' ')
        : undefined,
      plateNumber: vehicle?.plateNumber,
      status: enumToApi(inv.status),
      laborTotal: inv.laborTotal,
      partsTotal: inv.partsTotal,
      taxAmount: inv.taxAmount,
      discountAmount: inv.discountAmount,
      totalAmount: inv.totalAmount,
      paidAmount: inv.paidAmount,
      balanceDue: Math.max(0, inv.totalAmount - inv.paidAmount),
      dueDate: inv.dueDate ? isoDate(inv.dueDate) : undefined,
      notes: inv.notes,
      invoiceType: inv.invoiceType,
      taxRate: inv.taxRate,
      emailedAt: inv.emailedAt ? isoDate(inv.emailedAt) : undefined,
      emailTo: inv.emailTo || undefined,
      emailStatus: inv.emailStatus || undefined,
      emailError: inv.emailError || undefined,
      lines,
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
