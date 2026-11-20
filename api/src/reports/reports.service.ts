import { BadRequestException, Injectable } from '@nestjs/common';
import type { BranchIdFilter } from '../common/workshop-scope';
import {
  CampaignChannel,
  CustomerStatus,
  EstimationStatus,
  InvoiceStatus,
  JobCardStatus,
  LeaveStatus,
  TechnicianStatus,
} from '@prisma/client';
import { enumFromApi, enumToApi, isoDate } from '../common/enum.util';
import { PrismaService } from '../prisma/prisma.service';
import { buildExcelReport } from './exporters/excel.exporter';
import { buildPdfReport } from './exporters/pdf.exporter';
import type { ReportQueryDto } from './report-filters.dto';
import {
  REPORT_CATALOG,
  type ReportResult,
  type ReportRow,
  type ReportType,
} from './report.types';

function parseDayStart(value?: string): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return undefined;
  d.setHours(0, 0, 0, 0);
  return d;
}

function parseDayEnd(value?: string): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return undefined;
  d.setHours(23, 59, 59, 999);
  return d;
}

function money(n: number): number {
  return Math.round(n * 100) / 100;
}

function appliedFilters(filters: ReportQueryDto): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      out[key] = String(value);
    }
  }
  return out;
}

function daysBetween(from: Date, to = new Date()): number {
  return Math.max(
    0,
    Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)),
  );
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  catalog() {
    return REPORT_CATALOG;
  }

  async build(
    branchId: BranchIdFilter,
    type: ReportType,
    filters: ReportQueryDto = {},
  ): Promise<ReportResult> {
    const def = REPORT_CATALOG.find((r) => r.type === type);
    if (!def) throw new BadRequestException(`Unknown report type: ${type}`);

    const builders: Record<
      ReportType,
      (branchId: BranchIdFilter, filters: ReportQueryDto) => Promise<Omit<ReportResult, 'type' | 'module' | 'title' | 'generatedAt' | 'filtersApplied'>>
    > = {
      job_status: this.jobStatus.bind(this),
      wip_aging: this.wipAging.bind(this),
      advisor_performance: this.advisorPerformance.bind(this),
      technician_productivity: this.technicianProductivity.bind(this),
      stock_valuation: this.stockValuation.bind(this),
      low_stock: this.lowStock.bind(this),
      parts_usage: this.partsUsage.bind(this),
      sales_summary: this.salesSummary.bind(this),
      unpaid_invoices: this.unpaidInvoices.bind(this),
      ar_aging: this.arAging.bind(this),
      tax_summary: this.taxSummary.bind(this),
      job_profit: this.jobProfit.bind(this),
      hr_headcount: this.hrHeadcount.bind(this),
      hr_attendance: this.hrAttendance.bind(this),
      hr_leave: this.hrLeave.bind(this),
      crm_customers: this.crmCustomers.bind(this),
      crm_top_customers: this.crmTopCustomers.bind(this),
      crm_inactive: this.crmInactive.bind(this),
      crm_campaigns: this.crmCampaigns.bind(this),
      crm_leads: this.crmLeads.bind(this),
    };

    const body = await builders[type](branchId, filters);
    return {
      type,
      module: def.module,
      title: def.title,
      generatedAt: new Date().toISOString(),
      filtersApplied: appliedFilters(filters),
      ...body,
    };
  }

  async export(
    branchId: BranchIdFilter,
    type: ReportType,
    format: 'pdf' | 'xlsx' | 'excel',
    filters: ReportQueryDto = {},
  ): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
    const report = await this.build(branchId, type, filters);
    const stamp = new Date().toISOString().slice(0, 10);
    const base = `garageone-${type}-${stamp}`;

    if (format === 'pdf') {
      return {
        buffer: await buildPdfReport(report),
        contentType: 'application/pdf',
        filename: `${base}.pdf`,
      };
    }

    return {
      buffer: await buildExcelReport(report),
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `${base}.xlsx`,
    };
  }

  /** Legacy dashboard snapshot used by older UI. */
  async operations(branchId: BranchIdFilter) {
    const report = await this.build(branchId, 'wip_aging', {});
    const jobStatus = await this.build(branchId, 'job_status', {});
    const advisor = await this.build(branchId, 'advisor_performance', {});
    const unpaid = await this.build(branchId, 'unpaid_invoices', {});
    const low = await this.build(branchId, 'low_stock', {});
    const tech = await this.build(branchId, 'technician_productivity', {});

    const jobStatusCounts: Record<string, number> = {};
    for (const row of jobStatus.rows) {
      jobStatusCounts[String(row.status)] = Number(row.count) || 0;
    }

    return {
      jobStatusCounts,
      wipAging: report.rows.map((r) => ({
        id: String(r.id),
        roNumber: String(r.roNumber),
        status: String(r.status),
        daysOpen: Number(r.daysOpen) || 0,
        createdAt: String(r.createdAt),
      })),
      advisorStats: advisor.rows.map((r) => ({
        creatorName: String(r.advisor),
        repairOrders: Number(r.repairOrders) || 0,
        estimationsApproved: Number(r.estimationsApproved) || 0,
        estimationsDenied: Number(r.estimationsDenied) || 0,
      })),
      unpaidInvoices: {
        count: Number(unpaid.summary.find((s) => s.label === 'Invoice count')?.value ?? unpaid.rows.length),
        amount: Number(unpaid.summary.find((s) => s.label === 'Outstanding amount')?.value ?? 0),
      },
      lowStockParts: low.rows.map((r) => ({
        id: String(r.id),
        partNumber: String(r.partNumber),
        name: String(r.name),
        quantity: Number(r.quantity) || 0,
        minReorderQty: Number(r.minReorderQty) || 0,
        sellingPrice: Number(r.sellingPrice) || 0,
        purchasePrice: Number(r.purchasePrice) || 0,
        location: String(r.location ?? ''),
        category: String(r.category ?? ''),
        brand: String(r.brand ?? ''),
        description: '',
        profitPercent: 0,
        profitAmount: 0,
        supplierId: undefined,
        unit: 'PCS',
        taxRate: 0,
        binLocation: '',
        barcode: '',
        serialTracked: false,
        batchTracked: false,
        maxStock: undefined,
        createdAt: '',
        updatedAt: '',
      })),
      technicianLoad: tech.rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        specialty: String(r.specialty),
        status: String(r.status),
        currentRoId: r.currentRoId ? String(r.currentRoId) : undefined,
      })),
    };
  }

  private async jobStatus(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const repairOrders = await this.prisma.repairOrder.findMany({
      where: this.roWhere(branchId, filters),
      select: { status: true },
    });

    const counts: Record<string, number> = {};
    for (const status of Object.values(JobCardStatus)) {
      counts[enumToApi(status)] = 0;
    }
    for (const ro of repairOrders) {
      counts[enumToApi(ro.status)] += 1;
    }

    if (filters.status) {
      const key = filters.status.toLowerCase();
      for (const k of Object.keys(counts)) {
        if (k !== key) counts[k] = 0;
      }
    }

    const rows: ReportRow[] = Object.entries(counts).map(([status, count]) => ({
      status,
      count,
    }));

    return {
      columns: [
        { key: 'status', label: 'Status' },
        { key: 'count', label: 'Count', align: 'right' as const },
      ],
      rows,
      summary: [
        { label: 'Total repair orders', value: repairOrders.length },
      ],
    };
  }

  private async wipAging(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const base = this.roWhere(branchId, filters);
    const repairOrders = await this.prisma.repairOrder.findMany({
      where: {
        ...base,
        ...(filters.status
          ? {}
          : { status: { not: JobCardStatus.DELIVERED } }),
      },
      include: {
        customer: { select: { firstName: true, secondName: true } },
        vehicle: { select: { plateNumber: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const now = new Date();
    const rows: ReportRow[] = repairOrders.map((ro) => ({
      id: ro.id,
      roNumber: ro.roNumber,
      customer: `${ro.customer.firstName} ${ro.customer.secondName}`.trim(),
      plate: ro.vehicle.plateNumber,
      status: enumToApi(ro.status),
      advisor: ro.advisorName,
      serviceType: ro.serviceType,
      daysOpen: daysBetween(ro.createdAt, now),
      promisedDelivery: ro.promisedDeliveryAt
        ? isoDate(ro.promisedDeliveryAt).slice(0, 10)
        : '',
      createdAt: isoDate(ro.createdAt),
    }));

    const avg =
      rows.length === 0
        ? 0
        : money(
            rows.reduce((s, r) => s + Number(r.daysOpen), 0) / rows.length,
          );

    return {
      columns: [
        { key: 'roNumber', label: 'RO #' },
        { key: 'customer', label: 'Customer' },
        { key: 'plate', label: 'Plate' },
        { key: 'status', label: 'Status' },
        { key: 'advisor', label: 'Advisor' },
        { key: 'daysOpen', label: 'Days open', align: 'right' as const },
        { key: 'promisedDelivery', label: 'Promised' },
        { key: 'createdAt', label: 'Created' },
      ],
      rows,
      summary: [
        { label: 'Open WIP', value: rows.length },
        { label: 'Average days open', value: avg },
      ],
    };
  }

  private async advisorPerformance(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const dateFrom = parseDayStart(filters.dateFrom);
    const dateTo = parseDayEnd(filters.dateTo);

    const repairOrders = await this.prisma.repairOrder.findMany({
      where: {
        branchId,
        ...(filters.advisorName
          ? {
              OR: [
                {
                  advisorName: {
                    contains: filters.advisorName,
                    mode: 'insensitive',
                  },
                },
                {
                  creatorName: {
                    contains: filters.advisorName,
                    mode: 'insensitive',
                  },
                },
              ],
            }
          : {}),
        ...(dateFrom || dateTo
          ? {
              createdAt: {
                ...(dateFrom ? { gte: dateFrom } : {}),
                ...(dateTo ? { lte: dateTo } : {}),
              },
            }
          : {}),
      },
      include: {
        invoices: {
          where: { status: { not: InvoiceStatus.VOID } },
          select: { totalAmount: true, paidAmount: true },
        },
      },
    });

    const estimations = await this.prisma.estimation.findMany({
      where: {
        branchId,
        ...(filters.advisorName
          ? {
              creatorName: {
                contains: filters.advisorName,
                mode: 'insensitive',
              },
            }
          : {}),
        ...(dateFrom || dateTo
          ? {
              createdAt: {
                ...(dateFrom ? { gte: dateFrom } : {}),
                ...(dateTo ? { lte: dateTo } : {}),
              },
            }
          : {}),
      },
    });

    const map = new Map<
      string,
      {
        advisor: string;
        repairOrders: number;
        estimationsApproved: number;
        estimationsDenied: number;
        sales: number;
        collected: number;
      }
    >();

    for (const ro of repairOrders) {
      const key = ro.advisorName || ro.creatorName || 'Unknown';
      const row = map.get(key) ?? {
        advisor: key,
        repairOrders: 0,
        estimationsApproved: 0,
        estimationsDenied: 0,
        sales: 0,
        collected: 0,
      };
      row.repairOrders += 1;
      row.sales += ro.invoices.reduce((s, i) => s + i.totalAmount, 0);
      row.collected += ro.invoices.reduce((s, i) => s + i.paidAmount, 0);
      map.set(key, row);
    }

    for (const est of estimations) {
      const key = est.creatorName || 'Unknown';
      const row = map.get(key) ?? {
        advisor: key,
        repairOrders: 0,
        estimationsApproved: 0,
        estimationsDenied: 0,
        sales: 0,
        collected: 0,
      };
      if (est.status === EstimationStatus.APPROVED) row.estimationsApproved += 1;
      if (est.status === EstimationStatus.DENIED) row.estimationsDenied += 1;
      map.set(key, row);
    }

    const rows: ReportRow[] = [...map.values()]
      .map((r) => ({
        ...r,
        sales: money(r.sales),
        collected: money(r.collected),
        approvalRate:
          r.estimationsApproved + r.estimationsDenied === 0
            ? 0
            : money(
                (r.estimationsApproved /
                  (r.estimationsApproved + r.estimationsDenied)) *
                  100,
              ),
      }))
      .sort((a, b) => Number(b.sales) - Number(a.sales));

    return {
      columns: [
        { key: 'advisor', label: 'Advisor' },
        { key: 'repairOrders', label: 'ROs', align: 'right' as const },
        { key: 'estimationsApproved', label: 'Est. approved', align: 'right' as const },
        { key: 'estimationsDenied', label: 'Est. denied', align: 'right' as const },
        { key: 'approvalRate', label: 'Approval %', align: 'right' as const },
        { key: 'sales', label: 'Sales', align: 'right' as const },
        { key: 'collected', label: 'Collected', align: 'right' as const },
      ],
      rows,
      summary: [
        { label: 'Advisors', value: rows.length },
        {
          label: 'Total sales',
          value: money(rows.reduce((s, r) => s + Number(r.sales), 0)),
        },
      ],
    };
  }

  private async technicianProductivity(
    branchId: BranchIdFilter,
    filters: ReportQueryDto,
  ) {
    const status = filters.status
      ? enumFromApi<TechnicianStatus>(
          filters.status,
          Object.values(TechnicianStatus),
        )
      : undefined;

    const technicians = await this.prisma.technician.findMany({
      where: {
        branchId,
        ...(status ? { status } : {}),
      },
      orderBy: { name: 'asc' },
    });

    const rows: ReportRow[] = technicians.map((t) => ({
      id: t.id,
      name: t.name,
      specialty: t.specialty,
      status: enumToApi(t.status),
      currentRoId: t.currentRoId ?? '',
      load: t.status === TechnicianStatus.WORKING ? 'Busy' : t.status === TechnicianStatus.IDLE ? 'Available' : 'Off',
    }));

    return {
      columns: [
        { key: 'name', label: 'Technician' },
        { key: 'specialty', label: 'Specialty' },
        { key: 'status', label: 'Status' },
        { key: 'load', label: 'Load' },
        { key: 'currentRoId', label: 'Current RO' },
      ],
      rows,
      summary: [
        {
          label: 'Working',
          value: rows.filter((r) => r.status === 'working').length,
        },
        {
          label: 'Idle',
          value: rows.filter((r) => r.status === 'idle').length,
        },
      ],
    };
  }

  private async stockValuation(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const parts = await this.prisma.sparePart.findMany({
      where: {
        branchId,
        ...(filters.location
          ? { location: { equals: filters.location, mode: 'insensitive' } }
          : {}),
      },
      orderBy: { partNumber: 'asc' },
    });

    const rows: ReportRow[] = parts.map((p) => {
      const costValue = money(p.quantity * p.purchasePrice);
      const sellValue = money(p.quantity * p.sellingPrice);
      return {
        id: p.id,
        partNumber: p.partNumber,
        name: p.name,
        location: p.location,
        quantity: p.quantity,
        purchasePrice: money(p.purchasePrice),
        sellingPrice: money(p.sellingPrice),
        costValue,
        sellValue,
        margin: money(sellValue - costValue),
      };
    });

    return {
      columns: [
        { key: 'partNumber', label: 'Part #' },
        { key: 'name', label: 'Name' },
        { key: 'location', label: 'Location' },
        { key: 'quantity', label: 'Qty', align: 'right' as const },
        { key: 'purchasePrice', label: 'Cost', align: 'right' as const },
        { key: 'sellingPrice', label: 'Sell', align: 'right' as const },
        { key: 'costValue', label: 'Cost value', align: 'right' as const },
        { key: 'sellValue', label: 'Sell value', align: 'right' as const },
        { key: 'margin', label: 'Margin', align: 'right' as const },
      ],
      rows,
      summary: [
        { label: 'SKUs', value: rows.length },
        {
          label: 'Total cost value',
          value: money(rows.reduce((s, r) => s + Number(r.costValue), 0)),
        },
        {
          label: 'Total sell value',
          value: money(rows.reduce((s, r) => s + Number(r.sellValue), 0)),
        },
      ],
    };
  }

  private async lowStock(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const parts = await this.prisma.sparePart.findMany({
      where: {
        branchId,
        ...(filters.location
          ? { location: { equals: filters.location, mode: 'insensitive' } }
          : {}),
      },
      orderBy: { partNumber: 'asc' },
    });

    const rows: ReportRow[] = parts
      .filter((p) => p.minReorderQty > 0 && p.quantity <= p.minReorderQty)
      .map((p) => ({
        id: p.id,
        partNumber: p.partNumber,
        name: p.name,
        location: p.location,
        quantity: p.quantity,
        minReorderQty: p.minReorderQty,
        shortfall: money(Math.max(0, p.minReorderQty - p.quantity)),
        purchasePrice: money(p.purchasePrice),
        sellingPrice: money(p.sellingPrice),
        category: p.category,
        brand: p.brand,
      }));

    return {
      columns: [
        { key: 'partNumber', label: 'Part #' },
        { key: 'name', label: 'Name' },
        { key: 'location', label: 'Location' },
        { key: 'quantity', label: 'Qty', align: 'right' as const },
        { key: 'minReorderQty', label: 'Min', align: 'right' as const },
        { key: 'shortfall', label: 'Shortfall', align: 'right' as const },
      ],
      rows,
      summary: [{ label: 'Low stock SKUs', value: rows.length }],
    };
  }

  private async partsUsage(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const dateFrom = parseDayStart(filters.dateFrom);
    const dateTo = parseDayEnd(filters.dateTo);

    const issues = await this.prisma.partsIssue.findMany({
      where: {
        branchId,
        ...(dateFrom || dateTo
          ? {
              createdAt: {
                ...(dateFrom ? { gte: dateFrom } : {}),
                ...(dateTo ? { lte: dateTo } : {}),
              },
            }
          : {}),
      },
      include: {
        repairOrder: { select: { roNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows: ReportRow[] = issues.map((i) => ({
      roNumber: i.repairOrder.roNumber,
      partNumber: i.partNumber,
      partName: i.partName,
      qty: i.qty,
      unitCost: money(i.unitCost),
      amount: money(i.qty * i.unitCost),
      fromInventory: i.fromInventory ? 'Yes' : 'No',
      issuedAt: isoDate(i.createdAt),
    }));

    return {
      columns: [
        { key: 'roNumber', label: 'RO #' },
        { key: 'partNumber', label: 'Part #' },
        { key: 'partName', label: 'Part name' },
        { key: 'qty', label: 'Qty', align: 'right' as const },
        { key: 'unitCost', label: 'Unit cost', align: 'right' as const },
        { key: 'amount', label: 'Amount', align: 'right' as const },
        { key: 'fromInventory', label: 'From stock' },
        { key: 'issuedAt', label: 'Issued at' },
      ],
      rows,
      summary: [
        { label: 'Issues', value: rows.length },
        {
          label: 'Total amount',
          value: money(rows.reduce((s, r) => s + Number(r.amount), 0)),
        },
      ],
    };
  }

  private async salesSummary(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const invoices = await this.prisma.invoice.findMany({
      where: this.invoiceWhere(branchId, filters),
      include: {
        customer: { select: { firstName: true, secondName: true } },
        repairOrder: { select: { roNumber: true, paymentType: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    let filtered = invoices;
    if (filters.paymentType) {
      const pt = filters.paymentType.toUpperCase();
      filtered = invoices.filter(
        (inv) => (inv.repairOrder?.paymentType ?? 'CASH') === pt,
      );
    }

    const rows: ReportRow[] = filtered.map((inv) => ({
      invoiceNumber: inv.invoiceNumber,
      roNumber: inv.repairOrder?.roNumber ?? '',
      customer: `${inv.customer.firstName} ${inv.customer.secondName}`.trim(),
      status: enumToApi(inv.status),
      laborTotal: money(inv.laborTotal),
      partsTotal: money(inv.partsTotal),
      taxAmount: money(inv.taxAmount),
      discountAmount: money(inv.discountAmount),
      totalAmount: money(inv.totalAmount),
      paidAmount: money(inv.paidAmount),
      balance: money(inv.totalAmount - inv.paidAmount),
      createdAt: isoDate(inv.createdAt).slice(0, 10),
    }));

    return {
      columns: [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'roNumber', label: 'RO #' },
        { key: 'customer', label: 'Customer' },
        { key: 'status', label: 'Status' },
        { key: 'laborTotal', label: 'Labor', align: 'right' as const },
        { key: 'partsTotal', label: 'Parts', align: 'right' as const },
        { key: 'taxAmount', label: 'Tax', align: 'right' as const },
        { key: 'totalAmount', label: 'Total', align: 'right' as const },
        { key: 'paidAmount', label: 'Paid', align: 'right' as const },
        { key: 'balance', label: 'Balance', align: 'right' as const },
      ],
      rows,
      summary: [
        { label: 'Invoices', value: rows.length },
        {
          label: 'Labor revenue',
          value: money(rows.reduce((s, r) => s + Number(r.laborTotal), 0)),
        },
        {
          label: 'Parts revenue',
          value: money(rows.reduce((s, r) => s + Number(r.partsTotal), 0)),
        },
        {
          label: 'Gross sales',
          value: money(rows.reduce((s, r) => s + Number(r.totalAmount), 0)),
        },
      ],
    };
  }

  private async unpaidInvoices(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const invoices = await this.prisma.invoice.findMany({
      where: {
        ...this.invoiceWhere(branchId, {
          ...filters,
          invoiceStatus: filters.invoiceStatus,
        }),
        status: filters.invoiceStatus
          ? enumFromApi<InvoiceStatus>(
              filters.invoiceStatus,
              Object.values(InvoiceStatus),
            )
          : {
              in: [
                InvoiceStatus.POSTED,
                InvoiceStatus.PARTIAL,
                InvoiceStatus.DRAFT,
              ],
            },
      },
      include: {
        customer: { select: { firstName: true, secondName: true, mobile: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const rows: ReportRow[] = invoices
      .filter((inv) => inv.totalAmount - inv.paidAmount > 0.001)
      .map((inv) => ({
        invoiceNumber: inv.invoiceNumber,
        customer: `${inv.customer.firstName} ${inv.customer.secondName}`.trim(),
        mobile: inv.customer.mobile,
        status: enumToApi(inv.status),
        totalAmount: money(inv.totalAmount),
        paidAmount: money(inv.paidAmount),
        balance: money(inv.totalAmount - inv.paidAmount),
        dueDate: inv.dueDate ? isoDate(inv.dueDate).slice(0, 10) : '',
        createdAt: isoDate(inv.createdAt).slice(0, 10),
      }));

    return {
      columns: [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'customer', label: 'Customer' },
        { key: 'mobile', label: 'Mobile' },
        { key: 'status', label: 'Status' },
        { key: 'totalAmount', label: 'Total', align: 'right' as const },
        { key: 'paidAmount', label: 'Paid', align: 'right' as const },
        { key: 'balance', label: 'Balance', align: 'right' as const },
        { key: 'dueDate', label: 'Due' },
      ],
      rows,
      summary: [
        { label: 'Invoice count', value: rows.length },
        {
          label: 'Outstanding amount',
          value: money(rows.reduce((s, r) => s + Number(r.balance), 0)),
        },
      ],
    };
  }

  private async arAging(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const invoices = await this.prisma.invoice.findMany({
      where: {
        ...this.invoiceWhere(branchId, filters),
        status: {
          in: [InvoiceStatus.POSTED, InvoiceStatus.PARTIAL, InvoiceStatus.DRAFT],
        },
      },
      include: {
        customer: { select: { firstName: true, secondName: true } },
      },
    });

    const now = new Date();
    const buckets = {
      '0-30': 0,
      '31-60': 0,
      '61-90': 0,
      '90+': 0,
    };

    const rows: ReportRow[] = invoices
      .map((inv) => {
        const balance = money(inv.totalAmount - inv.paidAmount);
        if (balance <= 0) return null;
        const age = daysBetween(inv.dueDate ?? inv.createdAt, now);
        let bucket: keyof typeof buckets = '0-30';
        if (age > 90) bucket = '90+';
        else if (age > 60) bucket = '61-90';
        else if (age > 30) bucket = '31-60';
        buckets[bucket] += balance;
        return {
          invoiceNumber: inv.invoiceNumber,
          customer: `${inv.customer.firstName} ${inv.customer.secondName}`.trim(),
          balance,
          ageDays: age,
          bucket,
          dueDate: inv.dueDate ? isoDate(inv.dueDate).slice(0, 10) : '',
        };
      })
      .filter(Boolean) as ReportRow[];

    return {
      columns: [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'customer', label: 'Customer' },
        { key: 'balance', label: 'Balance', align: 'right' as const },
        { key: 'ageDays', label: 'Age (days)', align: 'right' as const },
        { key: 'bucket', label: 'Bucket' },
        { key: 'dueDate', label: 'Due' },
      ],
      rows,
      summary: [
        { label: '0-30 days', value: money(buckets['0-30']) },
        { label: '31-60 days', value: money(buckets['31-60']) },
        { label: '61-90 days', value: money(buckets['61-90']) },
        { label: '90+ days', value: money(buckets['90+']) },
      ],
    };
  }

  private async taxSummary(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const invoices = await this.prisma.invoice.findMany({
      where: this.invoiceWhere(branchId, filters),
      include: {
        customer: { select: { firstName: true, secondName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows: ReportRow[] = invoices.map((inv) => ({
      invoiceNumber: inv.invoiceNumber,
      customer: `${inv.customer.firstName} ${inv.customer.secondName}`.trim(),
      status: enumToApi(inv.status),
      taxRate: inv.taxRate,
      taxableBase: money(inv.laborTotal + inv.partsTotal - inv.discountAmount),
      taxAmount: money(inv.taxAmount),
      totalAmount: money(inv.totalAmount),
      createdAt: isoDate(inv.createdAt).slice(0, 10),
    }));

    return {
      columns: [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'customer', label: 'Customer' },
        { key: 'status', label: 'Status' },
        { key: 'taxRate', label: 'Tax %', align: 'right' as const },
        { key: 'taxableBase', label: 'Taxable', align: 'right' as const },
        { key: 'taxAmount', label: 'Tax', align: 'right' as const },
        { key: 'totalAmount', label: 'Total', align: 'right' as const },
      ],
      rows,
      summary: [
        {
          label: 'Tax collected',
          value: money(rows.reduce((s, r) => s + Number(r.taxAmount), 0)),
        },
      ],
    };
  }

  private async jobProfit(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const repairOrders = await this.prisma.repairOrder.findMany({
      where: this.roWhere(branchId, filters),
      include: {
        customer: { select: { firstName: true, secondName: true } },
        laborLines: true,
        partLines: true,
        partsIssues: true,
        invoices: {
          where: { status: { not: InvoiceStatus.VOID } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows: ReportRow[] = repairOrders.map((ro) => {
      const laborRevenue = money(
        ro.laborLines.reduce((s, l) => s + l.amount, 0),
      );
      const partsRevenue = money(
        ro.partLines.reduce((s, p) => s + p.amount, 0),
      );
      const partsCost = money(
        ro.partsIssues.reduce((s, i) => s + i.qty * i.unitCost, 0),
      );
      const invoiceTotal = money(
        ro.invoices.reduce((s, i) => s + i.totalAmount, 0),
      );
      const gross = money(laborRevenue + partsRevenue - partsCost);
      return {
        roNumber: ro.roNumber,
        customer: `${ro.customer.firstName} ${ro.customer.secondName}`.trim(),
        advisor: ro.advisorName,
        status: enumToApi(ro.status),
        serviceType: ro.serviceType,
        laborRevenue,
        partsRevenue,
        partsCost,
        invoiceTotal,
        grossProfit: gross,
        marginPct:
          laborRevenue + partsRevenue === 0
            ? 0
            : money((gross / (laborRevenue + partsRevenue)) * 100),
        createdAt: isoDate(ro.createdAt).slice(0, 10),
      };
    });

    return {
      columns: [
        { key: 'roNumber', label: 'RO #' },
        { key: 'customer', label: 'Customer' },
        { key: 'advisor', label: 'Advisor' },
        { key: 'status', label: 'Status' },
        { key: 'laborRevenue', label: 'Labor', align: 'right' as const },
        { key: 'partsRevenue', label: 'Parts', align: 'right' as const },
        { key: 'partsCost', label: 'Parts cost', align: 'right' as const },
        { key: 'grossProfit', label: 'Gross', align: 'right' as const },
        { key: 'marginPct', label: 'Margin %', align: 'right' as const },
      ],
      rows,
      summary: [
        {
          label: 'Gross profit',
          value: money(rows.reduce((s, r) => s + Number(r.grossProfit), 0)),
        },
        {
          label: 'Invoice total',
          value: money(rows.reduce((s, r) => s + Number(r.invoiceTotal), 0)),
        },
      ],
    };
  }

  private async hrHeadcount(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const employees = await this.prisma.employee.findMany({
      where: {
        branchId,
        ...(filters.department
          ? {
              department: {
                contains: filters.department,
                mode: 'insensitive',
              },
            }
          : {}),
        ...(filters.status === 'active'
          ? { isActive: true }
          : filters.status === 'inactive'
            ? { isActive: false }
            : {}),
      },
      orderBy: [{ department: 'asc' }, { name: 'asc' }],
    });

    const rows: ReportRow[] = employees.map((e) => ({
      employeeNumber: e.employeeNumber,
      name: e.name,
      role: e.role,
      department: e.department,
      employmentType: enumToApi(e.employmentType),
      status: e.isActive ? 'active' : 'inactive',
      joiningDate: isoDate(e.joiningDate).slice(0, 10),
      baseSalary: money(e.baseSalary),
      visaExpiry: e.visaExpiry ? isoDate(e.visaExpiry).slice(0, 10) : '',
      licenseExpiry: e.licenseExpiry
        ? isoDate(e.licenseExpiry).slice(0, 10)
        : '',
    }));

    return {
      columns: [
        { key: 'employeeNumber', label: 'Emp #' },
        { key: 'name', label: 'Name' },
        { key: 'role', label: 'Role' },
        { key: 'department', label: 'Department' },
        { key: 'employmentType', label: 'Type' },
        { key: 'status', label: 'Status' },
        { key: 'baseSalary', label: 'Base salary', align: 'right' as const },
        { key: 'joiningDate', label: 'Joined' },
      ],
      rows,
      summary: [
        { label: 'Headcount', value: rows.length },
        {
          label: 'Active',
          value: rows.filter((r) => r.status === 'active').length,
        },
        {
          label: 'Payroll cost (base)',
          value: money(rows.reduce((s, r) => s + Number(r.baseSalary), 0)),
        },
      ],
    };
  }

  private async hrAttendance(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const dateFrom = parseDayStart(filters.dateFrom);
    const dateTo = parseDayEnd(filters.dateTo);

    const rowsDb = await this.prisma.attendance.findMany({
      where: {
        employee: {
          branchId,
          ...(filters.department
            ? {
                department: {
                  contains: filters.department,
                  mode: 'insensitive',
                },
              }
            : {}),
        },
        ...(dateFrom || dateTo
          ? {
              date: {
                ...(dateFrom ? { gte: dateFrom } : {}),
                ...(dateTo ? { lte: dateTo } : {}),
              },
            }
          : {}),
      },
      include: {
        employee: {
          select: { name: true, employeeNumber: true, department: true },
        },
      },
      orderBy: [{ date: 'desc' }, { employeeId: 'asc' }],
    });

    const rows: ReportRow[] = rowsDb.map((a) => ({
      employeeNumber: a.employee.employeeNumber,
      name: a.employee.name,
      department: a.employee.department,
      date: isoDate(a.date).slice(0, 10),
      clockIn: a.clockIn ? isoDate(a.clockIn) : '',
      clockOut: a.clockOut ? isoDate(a.clockOut) : '',
      overtimeHours: a.overtimeHours,
      notes: a.notes,
    }));

    return {
      columns: [
        { key: 'employeeNumber', label: 'Emp #' },
        { key: 'name', label: 'Name' },
        { key: 'department', label: 'Department' },
        { key: 'date', label: 'Date' },
        { key: 'clockIn', label: 'Clock in' },
        { key: 'clockOut', label: 'Clock out' },
        { key: 'overtimeHours', label: 'OT hrs', align: 'right' as const },
      ],
      rows,
      summary: [
        { label: 'Records', value: rows.length },
        {
          label: 'Total overtime hours',
          value: money(rows.reduce((s, r) => s + Number(r.overtimeHours), 0)),
        },
      ],
    };
  }

  private async hrLeave(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const dateFrom = parseDayStart(filters.dateFrom);
    const dateTo = parseDayEnd(filters.dateTo);
    const status = filters.status
      ? enumFromApi<LeaveStatus>(filters.status, Object.values(LeaveStatus))
      : undefined;

    const leaves = await this.prisma.leaveRequest.findMany({
      where: {
        ...(status ? { status } : {}),
        employee: {
          branchId,
          ...(filters.department
            ? {
                department: {
                  contains: filters.department,
                  mode: 'insensitive',
                },
              }
            : {}),
        },
        ...(dateFrom || dateTo
          ? {
              OR: [
                {
                  startDate: {
                    ...(dateFrom ? { gte: dateFrom } : {}),
                    ...(dateTo ? { lte: dateTo } : {}),
                  },
                },
                {
                  endDate: {
                    ...(dateFrom ? { gte: dateFrom } : {}),
                    ...(dateTo ? { lte: dateTo } : {}),
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        employee: {
          select: { name: true, employeeNumber: true, department: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows: ReportRow[] = leaves.map((l) => ({
      employeeNumber: l.employee.employeeNumber,
      name: l.employee.name,
      department: l.employee.department,
      type: l.type,
      status: enumToApi(l.status),
      startDate: isoDate(l.startDate).slice(0, 10),
      endDate: isoDate(l.endDate).slice(0, 10),
      reason: l.reason,
    }));

    return {
      columns: [
        { key: 'employeeNumber', label: 'Emp #' },
        { key: 'name', label: 'Name' },
        { key: 'department', label: 'Department' },
        { key: 'type', label: 'Leave type' },
        { key: 'status', label: 'Status' },
        { key: 'startDate', label: 'Start' },
        { key: 'endDate', label: 'End' },
      ],
      rows,
      summary: [
        { label: 'Requests', value: rows.length },
        {
          label: 'Pending',
          value: rows.filter((r) => r.status === 'pending').length,
        },
      ],
    };
  }

  private async crmCustomers(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const dateFrom = parseDayStart(filters.dateFrom);
    const dateTo = parseDayEnd(filters.dateTo);
    const customerStatus = filters.customerStatus
      ? enumFromApi<CustomerStatus>(
          filters.customerStatus,
          Object.values(CustomerStatus),
        )
      : undefined;

    const customers = await this.prisma.customer.findMany({
      where: {
        branchId,
        ...(customerStatus ? { status: customerStatus } : {}),
      },
      include: {
        repairOrders: {
          where:
            dateFrom || dateTo
              ? {
                  createdAt: {
                    ...(dateFrom ? { gte: dateFrom } : {}),
                    ...(dateTo ? { lte: dateTo } : {}),
                  },
                }
              : undefined,
          select: { id: true },
        },
        invoices: {
          where: {
            status: { not: InvoiceStatus.VOID },
            ...(dateFrom || dateTo
              ? {
                  createdAt: {
                    ...(dateFrom ? { gte: dateFrom } : {}),
                    ...(dateTo ? { lte: dateTo } : {}),
                  },
                }
              : {}),
          },
          select: { totalAmount: true, paidAmount: true },
        },
      },
      orderBy: { customerNumber: 'asc' },
    });

    const rows: ReportRow[] = customers.map((c) => ({
      customerNumber: c.customerNumber,
      name: `${c.firstName} ${c.secondName}`.trim(),
      mobile: c.mobile,
      type: enumToApi(c.type),
      status: enumToApi(c.status),
      visits: c.repairOrders.length,
      spend: money(c.invoices.reduce((s, i) => s + i.totalAmount, 0)),
      collected: money(c.invoices.reduce((s, i) => s + i.paidAmount, 0)),
      source: c.source,
      city: c.city,
    }));

    return {
      columns: [
        { key: 'customerNumber', label: 'Cust #' },
        { key: 'name', label: 'Name' },
        { key: 'mobile', label: 'Mobile' },
        { key: 'type', label: 'Type' },
        { key: 'status', label: 'Status' },
        { key: 'visits', label: 'Visits', align: 'right' as const },
        { key: 'spend', label: 'Spend', align: 'right' as const },
        { key: 'collected', label: 'Collected', align: 'right' as const },
      ],
      rows,
      summary: [
        { label: 'Customers', value: rows.length },
        {
          label: 'Total spend',
          value: money(rows.reduce((s, r) => s + Number(r.spend), 0)),
        },
      ],
    };
  }

  private async crmTopCustomers(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const base = await this.crmCustomers(branchId, filters);
    const rows = [...base.rows]
      .sort((a, b) => Number(b.spend) - Number(a.spend))
      .slice(0, 50);

    return {
      columns: base.columns,
      rows,
      summary: [
        { label: 'Top customers shown', value: rows.length },
        {
          label: 'Spend (top)',
          value: money(rows.reduce((s, r) => s + Number(r.spend), 0)),
        },
      ],
    };
  }

  private async crmInactive(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const cutoff = parseDayStart(filters.dateFrom) ?? new Date();
    if (!filters.dateFrom) {
      cutoff.setDate(cutoff.getDate() - 90);
    }

    const customers = await this.prisma.customer.findMany({
      where: { branchId },
      include: {
        repairOrders: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { createdAt: true, roNumber: true },
        },
        invoices: {
          where: { status: { not: InvoiceStatus.VOID } },
          select: { totalAmount: true },
        },
      },
      orderBy: { updatedAt: 'asc' },
    });

    const rows: ReportRow[] = customers
      .filter((c) => {
        if (enumToApi(c.status) === 'inactive') return true;
        const last = c.repairOrders[0]?.createdAt;
        return !last || last < cutoff;
      })
      .map((c) => {
        const lastVisit = c.repairOrders[0]?.createdAt;
        return {
          customerNumber: c.customerNumber,
          name: `${c.firstName} ${c.secondName}`.trim(),
          mobile: c.mobile,
          status: enumToApi(c.status),
          lastVisit: lastVisit ? isoDate(lastVisit).slice(0, 10) : 'Never',
          daysSince: lastVisit ? daysBetween(lastVisit) : '',
          lifetimeSpend: money(
            c.invoices.reduce((s, i) => s + i.totalAmount, 0),
          ),
        };
      });

    return {
      columns: [
        { key: 'customerNumber', label: 'Cust #' },
        { key: 'name', label: 'Name' },
        { key: 'mobile', label: 'Mobile' },
        { key: 'status', label: 'Status' },
        { key: 'lastVisit', label: 'Last visit' },
        { key: 'daysSince', label: 'Days since', align: 'right' as const },
        { key: 'lifetimeSpend', label: 'Lifetime spend', align: 'right' as const },
      ],
      rows,
      summary: [{ label: 'At-risk / inactive', value: rows.length }],
    };
  }

  private async crmCampaigns(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const dateFrom = parseDayStart(filters.dateFrom);
    const dateTo = parseDayEnd(filters.dateTo);
    const channel = filters.channel
      ? enumFromApi<CampaignChannel>(
          filters.channel,
          Object.values(CampaignChannel),
        )
      : undefined;

    const campaigns = await this.prisma.campaign.findMany({
      where: {
        branchId,
        ...(channel ? { channel } : {}),
        ...(dateFrom || dateTo
          ? {
              createdAt: {
                ...(dateFrom ? { gte: dateFrom } : {}),
                ...(dateTo ? { lte: dateTo } : {}),
              },
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows: ReportRow[] = campaigns.map((c) => ({
      name: c.name,
      channel: enumToApi(c.channel),
      audience: c.audience,
      sentCount: c.sentCount,
      offerCode: c.offerCode,
      scheduledAt: c.scheduledAt ? isoDate(c.scheduledAt) : '',
      createdAt: isoDate(c.createdAt).slice(0, 10),
    }));

    return {
      columns: [
        { key: 'name', label: 'Campaign' },
        { key: 'channel', label: 'Channel' },
        { key: 'audience', label: 'Audience' },
        { key: 'sentCount', label: 'Sent', align: 'right' as const },
        { key: 'offerCode', label: 'Offer' },
        { key: 'createdAt', label: 'Created' },
      ],
      rows,
      summary: [
        { label: 'Campaigns', value: rows.length },
        {
          label: 'Total sends',
          value: rows.reduce((s, r) => s + Number(r.sentCount), 0),
        },
      ],
    };
  }

  private async crmLeads(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const dateFrom = parseDayStart(filters.dateFrom);
    const dateTo = parseDayEnd(filters.dateTo);

    const leads = await this.prisma.lead.findMany({
      where: {
        OR: [{ branchId }, { branchId: null }],
        ...(filters.stage
          ? { stage: { equals: filters.stage, mode: 'insensitive' } }
          : {}),
        ...(dateFrom || dateTo
          ? {
              createdAt: {
                ...(dateFrom ? { gte: dateFrom } : {}),
                ...(dateTo ? { lte: dateTo } : {}),
              },
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    // Prefer branch-specific leads; include null branch leads for this garage context
    const scoped = leads.filter((l) => !l.branchId || l.branchId === branchId);

    const rows: ReportRow[] = scoped.map((l) => ({
      name: l.name,
      phone: l.phone,
      source: l.source,
      stage: l.stage,
      expectedValue: money(l.expectedValue),
      assignedTo: l.assignedTo,
      nextFollowUp: l.nextFollowUp
        ? isoDate(l.nextFollowUp).slice(0, 10)
        : '',
      createdAt: isoDate(l.createdAt).slice(0, 10),
    }));

    return {
      columns: [
        { key: 'name', label: 'Lead' },
        { key: 'phone', label: 'Phone' },
        { key: 'source', label: 'Source' },
        { key: 'stage', label: 'Stage' },
        { key: 'expectedValue', label: 'Expected', align: 'right' as const },
        { key: 'assignedTo', label: 'Assigned' },
        { key: 'nextFollowUp', label: 'Follow-up' },
      ],
      rows,
      summary: [
        { label: 'Leads', value: rows.length },
        {
          label: 'Pipeline value',
          value: money(rows.reduce((s, r) => s + Number(r.expectedValue), 0)),
        },
      ],
    };
  }

  private roWhere(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const dateFrom = parseDayStart(filters.dateFrom);
    const dateTo = parseDayEnd(filters.dateTo);
    const status = filters.status
      ? enumFromApi<JobCardStatus>(
          filters.status,
          Object.values(JobCardStatus),
        )
      : undefined;

    return {
      branchId,
      ...(status ? { status } : {}),
      ...(filters.advisorName
        ? {
            advisorName: {
              contains: filters.advisorName,
              mode: 'insensitive' as const,
            },
          }
        : {}),
      ...(filters.serviceType
        ? {
            serviceType: {
              equals: filters.serviceType,
              mode: 'insensitive' as const,
            },
          }
        : {}),
      ...(filters.paymentType
        ? { paymentType: filters.paymentType.toUpperCase() as never }
        : {}),
      ...(dateFrom || dateTo
        ? {
            createdAt: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {}),
            },
          }
        : {}),
    };
  }

  private invoiceWhere(branchId: BranchIdFilter, filters: ReportQueryDto) {
    const dateFrom = parseDayStart(filters.dateFrom);
    const dateTo = parseDayEnd(filters.dateTo);
    const status = filters.invoiceStatus
      ? enumFromApi<InvoiceStatus>(
          filters.invoiceStatus,
          Object.values(InvoiceStatus),
        )
      : undefined;

    return {
      branchId,
      ...(status ? { status } : {}),
      ...(dateFrom || dateTo
        ? {
            createdAt: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {}),
            },
          }
        : {}),
    };
  }
}
