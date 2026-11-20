import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { isoDate } from '../common/enum.util';
import { PrismaService } from '../prisma/prisma.service';
import type { RequestUser } from '../auth/auth.types';

@Injectable()
export class PlatformService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(user: RequestUser) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({
      where: { id: user.tenantId },
    });
    const [
      tenants,
      activeTenants,
      branches,
      users,
      vehicles,
      openApprovals,
      pendingPrivacy,
      openSyncConflicts,
      integrationsEnabled,
    ] = await Promise.all([
      this.prisma.tenant.count(),
      this.prisma.tenant.count({ where: { status: 'active' } }),
      this.prisma.branch.count({ where: { tenantId: user.tenantId } }),
      this.prisma.user.count({ where: { tenantId: user.tenantId } }),
      this.prisma.vehicle.count({
        where: { branch: { tenantId: user.tenantId } },
      }),
      this.prisma.approvalRequest.count({
        where: { tenantId: user.tenantId, status: 'pending' },
      }),
      this.prisma.privacyRequest.count({
        where: { tenantId: user.tenantId, status: 'pending' },
      }),
      this.prisma.syncConflict.count({
        where: { tenantId: user.tenantId, resolution: 'pending' },
      }),
      this.prisma.integration.count({
        where: { tenantId: user.tenantId, enabled: true },
      }),
    ]);

    return {
      tenants,
      activeTenants,
      branches,
      users,
      openApprovals,
      pendingPrivacy,
      openSyncConflicts,
      integrationsEnabled,
      demoMode: tenant.demoMode,
      planCode: tenant.planCode,
      usage: {
        users,
        maxUsers: tenant.maxUsers,
        vehicles,
        maxVehicles: tenant.maxVehicles,
        locations: branches,
        maxLocations: tenant.maxLocations,
      },
    };
  }

  // ----- Tenants / branches / plans -----
  listTenants() {
    return this.prisma.tenant.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { branches: true, users: true } } },
    });
  }

  async createTenant(input: {
    name: string;
    planCode?: string;
    currency?: string;
    language?: string;
    timezone?: string;
    adminEmail: string;
    adminName: string;
    adminPasswordHash: string;
  }) {
    const plan = input.planCode
      ? await this.prisma.subscriptionPlan.findUnique({
          where: { code: input.planCode },
        })
      : await this.prisma.subscriptionPlan.findFirst({
          where: { code: 'starter' },
        });

    const tenant = await this.prisma.tenant.create({
      data: {
        name: input.name,
        planCode: plan?.code ?? 'starter',
        currency: input.currency ?? 'SAR',
        language: input.language ?? 'en',
        timezone: input.timezone ?? 'Asia/Riyadh',
        maxUsers: plan?.maxUsers ?? 25,
        maxVehicles: plan?.maxVehicles ?? 500,
        maxLocations: plan?.maxLocations ?? 3,
      },
    });
    const branch = await this.prisma.branch.create({
      data: {
        name: 'Main Workshop',
        tenantId: tenant.id,
        code: 'MAIN',
        city: '',
      },
    });
    await this.prisma.tenantSettings.create({
      data: { tenantId: tenant.id },
    });
    await this.prisma.user.create({
      data: {
        email: input.adminEmail,
        name: input.adminName,
        passwordHash: input.adminPasswordHash,
        role: 'GARAGE_OWNER',
        tenantId: tenant.id,
        branchId: branch.id,
      },
    });
    await this.ensureDefaults(tenant.id, branch.id);
    return this.prisma.tenant.findUnique({
      where: { id: tenant.id },
      include: { branches: true },
    });
  }

  async updateTenant(
    id: string,
    data: Partial<{
      name: string;
      status: string;
      planCode: string;
      brandingLogo: string;
      brandingPrimary: string;
      currency: string;
      language: string;
      timezone: string;
      featureFlags: object;
      customDomain: string;
      demoMode: boolean;
      maxUsers: number;
      maxVehicles: number;
      maxLocations: number;
    }>,
  ) {
    return this.prisma.tenant.update({ where: { id }, data: data as never });
  }

  listBranches(tenantId: string) {
    return this.prisma.branch.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
  }

  createBranch(
    tenantId: string,
    data: {
      name: string;
      code?: string;
      address?: string;
      city?: string;
      phone?: string;
      bayCount?: number;
    },
  ) {
    return this.prisma.branch.create({
      data: {
        tenantId,
        name: data.name,
        code: data.code ?? '',
        address: data.address ?? '',
        city: data.city ?? '',
        phone: data.phone ?? '',
        bayCount: data.bayCount ?? 4,
      },
    });
  }

  async updateBranch(
    tenantId: string,
    id: string,
    data: Partial<{
      name: string;
      code: string;
      address: string;
      city: string;
      phone: string;
      isActive: boolean;
      bayCount: number;
      settings: object;
    }>,
  ) {
    const existing = await this.prisma.branch.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Workshop not found');
    }
    return this.prisma.branch.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.code !== undefined ? { code: data.code } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.bayCount !== undefined ? { bayCount: Number(data.bayCount) } : {}),
        ...(data.isActive !== undefined ? { isActive: Boolean(data.isActive) } : {}),
        ...(data.settings !== undefined ? { settings: data.settings } : {}),
      },
    });
  }

  listPlans() {
    return this.prisma.subscriptionPlan.findMany({ orderBy: { priceMonthly: 'asc' } });
  }

  upsertPlan(data: {
    code: string;
    name: string;
    description?: string;
    priceMonthly?: number;
    billingCycle?: string;
    maxUsers?: number;
    maxVehicles?: number;
    maxLocations?: number;
    storageGb?: number;
    features?: string[];
    isActive?: boolean;
  }) {
    return this.prisma.subscriptionPlan.upsert({
      where: { code: data.code },
      create: {
        code: data.code,
        name: data.name,
        description: data.description ?? '',
        priceMonthly: data.priceMonthly ?? 0,
        billingCycle: data.billingCycle ?? 'monthly',
        maxUsers: data.maxUsers ?? 10,
        maxVehicles: data.maxVehicles ?? 200,
        maxLocations: data.maxLocations ?? 1,
        storageGb: data.storageGb ?? 5,
        features: data.features ?? [],
        isActive: data.isActive ?? true,
      },
      update: {
        name: data.name,
        description: data.description,
        priceMonthly: data.priceMonthly,
        billingCycle: data.billingCycle,
        maxUsers: data.maxUsers,
        maxVehicles: data.maxVehicles,
        maxLocations: data.maxLocations,
        storageGb: data.storageGb,
        features: data.features,
        isActive: data.isActive,
      },
    });
  }

  // ----- Settings / flags / security -----
  async getSettings(tenantId: string) {
    return (
      (await this.prisma.tenantSettings.findUnique({ where: { tenantId } })) ??
      (await this.prisma.tenantSettings.create({ data: { tenantId } }))
    );
  }

  async updateSettings(tenantId: string, data: Record<string, unknown>) {
    await this.getSettings(tenantId);
    return this.prisma.tenantSettings.update({
      where: { tenantId },
      data: data as never,
    });
  }

  listFlags(tenantId: string) {
    return this.prisma.featureFlag.findMany({
      where: { OR: [{ tenantId }, { tenantId: null }] },
      orderBy: { key: 'asc' },
    });
  }

  async upsertFlag(data: {
    tenantId?: string | null;
    key: string;
    enabled: boolean;
    note?: string;
  }) {
    const tenantId = data.tenantId ?? null;
    const existing = await this.prisma.featureFlag.findFirst({
      where: { tenantId, key: data.key },
    });
    if (existing) {
      return this.prisma.featureFlag.update({
        where: { id: existing.id },
        data: { enabled: data.enabled, note: data.note ?? existing.note },
      });
    }
    return this.prisma.featureFlag.create({
      data: {
        tenantId,
        key: data.key,
        enabled: data.enabled,
        note: data.note ?? '',
      },
    });
  }

  // ----- Catalog -----
  listLabor(branchId: string) {
    return this.prisma.laborCatalogItem.findMany({
      where: { branchId },
      orderBy: { code: 'asc' },
    });
  }

  createLabor(
    branchId: string,
    data: {
      code: string;
      name: string;
      category?: string;
      durationMin?: number;
      laborRate: number;
      taxRate?: number;
    },
  ) {
    return this.prisma.laborCatalogItem.create({
      data: {
        branchId,
        code: data.code,
        name: data.name,
        category: data.category ?? 'general',
        durationMin: data.durationMin ?? 60,
        laborRate: data.laborRate,
        taxRate: data.taxRate ?? 15,
      },
    });
  }

  listInspectionTemplates(branchId: string) {
    return this.prisma.inspectionTemplate.findMany({
      where: { branchId },
      orderBy: { name: 'asc' },
    });
  }

  createInspectionTemplate(
    branchId: string,
    data: { name: string; description?: string; areas: string[] },
  ) {
    return this.prisma.inspectionTemplate.create({
      data: {
        branchId,
        name: data.name,
        description: data.description ?? '',
        areas: data.areas,
      },
    });
  }

  // ----- Stock ops -----
  listStockMovements(branchId: string) {
    return this.prisma.stockMovement.findMany({
      where: { branchId },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async createStockMovement(
    branchId: string,
    data: {
      sparePartId: string;
      type: string;
      qty: number;
      fromLocation?: string;
      toLocation?: string;
      reference?: string;
      notes?: string;
      createdBy?: string;
    },
  ) {
    const part = await this.prisma.sparePart.findFirst({
      where: { id: data.sparePartId, branchId },
    });
    if (!part) throw new NotFoundException('Part not found');

    let nextQty = part.quantity;
    if (data.type === 'receipt' || data.type === 'return') nextQty += data.qty;
    else if (data.type === 'issue' || data.type === 'transfer')
      nextQty -= data.qty;
    else if (data.type === 'adjustment' || data.type === 'count')
      nextQty = data.qty;

    if (nextQty < 0) throw new BadRequestException('Insufficient stock');

    const [movement] = await this.prisma.$transaction([
      this.prisma.stockMovement.create({
        data: {
          branchId,
          sparePartId: data.sparePartId,
          type: data.type,
          qty: data.qty,
          fromLocation: data.fromLocation ?? part.location,
          toLocation: data.toLocation ?? '',
          reference: data.reference ?? '',
          notes: data.notes ?? '',
          createdBy: data.createdBy ?? '',
        },
      }),
      this.prisma.sparePart.update({
        where: { id: part.id },
        data: {
          quantity: nextQty,
          ...(data.toLocation && data.type === 'transfer'
            ? { location: data.toLocation }
            : {}),
        },
      }),
    ]);
    return movement;
  }

  listCycleCounts(branchId: string) {
    return this.prisma.cycleCount.findMany({
      where: { branchId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createCycleCount(
    branchId: string,
    data: {
      sparePartId: string;
      countedQty: number;
      notes?: string;
      countedBy?: string;
      applyAdjustment?: boolean;
    },
  ) {
    const part = await this.prisma.sparePart.findFirst({
      where: { id: data.sparePartId, branchId },
    });
    if (!part) throw new NotFoundException('Part not found');
    const variance = data.countedQty - part.quantity;
    const count = await this.prisma.cycleCount.create({
      data: {
        branchId,
        sparePartId: part.id,
        systemQty: part.quantity,
        countedQty: data.countedQty,
        variance,
        notes: data.notes ?? '',
        countedBy: data.countedBy ?? '',
      },
    });
    if (data.applyAdjustment) {
      await this.createStockMovement(branchId, {
        sparePartId: part.id,
        type: 'count',
        qty: data.countedQty,
        notes: `Cycle count ${count.id}`,
        createdBy: data.countedBy,
      });
    }
    return count;
  }

  // ----- Approvals -----
  listApprovals(tenantId: string, status?: string) {
    return this.prisma.approvalRequest.findMany({
      where: { tenantId, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  createApproval(data: {
    tenantId: string;
    branchId: string;
    type: string;
    entityType: string;
    entityId: string;
    title: string;
    amount?: number;
    requestedBy: string;
  }) {
    return this.prisma.approvalRequest.create({
      data: {
        ...data,
        amount: data.amount ?? 0,
      },
    });
  }

  decideApproval(
    id: string,
    decision: 'approved' | 'rejected',
    decidedBy: string,
    decisionNote?: string,
  ) {
    return this.prisma.approvalRequest.update({
      where: { id },
      data: {
        status: decision,
        decidedBy,
        decisionNote: decisionNote ?? '',
      },
    });
  }

  // ----- Accounting config -----
  listAccounts(tenantId: string) {
    return this.prisma.chartAccount.findMany({
      where: { tenantId },
      orderBy: { code: 'asc' },
    });
  }

  createAccount(
    tenantId: string,
    data: { code: string; name: string; type: string },
  ) {
    return this.prisma.chartAccount.create({
      data: { tenantId, ...data },
    });
  }

  listCreditNotes(branchId: string) {
    return this.prisma.creditNote.findMany({
      where: { branchId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createCreditNote(
    branchId: string,
    data: {
      invoiceId?: string;
      customerId: string;
      amount: number;
      reason?: string;
    },
  ) {
    const count = await this.prisma.creditNote.count({ where: { branchId } });
    return this.prisma.creditNote.create({
      data: {
        branchId,
        invoiceId: data.invoiceId,
        customerId: data.customerId,
        amount: data.amount,
        reason: data.reason ?? '',
        creditNumber: `CN-${String(count + 1).padStart(5, '0')}`,
      },
    });
  }

  listRates(tenantId: string) {
    return this.prisma.exchangeRate.findMany({
      where: { tenantId },
      orderBy: { effectiveAt: 'desc' },
      take: 50,
    });
  }

  createRate(
    tenantId: string,
    data: { fromCurrency: string; toCurrency: string; rate: number },
  ) {
    return this.prisma.exchangeRate.create({
      data: { tenantId, ...data },
    });
  }

  // ----- HR extras -----
  listCommissions(branchId: string) {
    return this.prisma.commissionRule.findMany({
      where: { branchId },
      orderBy: { name: 'asc' },
    });
  }

  createCommission(
    branchId: string,
    data: {
      name: string;
      roleTarget?: string;
      percent?: number;
      flatAmount?: number;
    },
  ) {
    return this.prisma.commissionRule.create({
      data: {
        branchId,
        name: data.name,
        roleTarget: data.roleTarget ?? 'technician',
        percent: data.percent ?? 0,
        flatAmount: data.flatAmount ?? 0,
      },
    });
  }

  // ----- CRM extras -----
  listConsents(customerId?: string) {
    return this.prisma.customerConsent.findMany({
      where: customerId ? { customerId } : undefined,
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
  }

  upsertConsent(data: {
    customerId: string;
    channel: string;
    optedIn: boolean;
    source?: string;
  }) {
    return this.prisma.customerConsent.upsert({
      where: {
        customerId_channel: {
          customerId: data.customerId,
          channel: data.channel,
        },
      },
      create: {
        customerId: data.customerId,
        channel: data.channel,
        optedIn: data.optedIn,
        source: data.source ?? 'admin',
      },
      update: { optedIn: data.optedIn, source: data.source ?? 'admin' },
    });
  }

  listNps(branchId: string) {
    return this.prisma.npsSurvey.findMany({
      where: { branchId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  createNps(
    branchId: string,
    data: {
      score: number;
      comment?: string;
      customerId?: string;
      repairOrderId?: string;
    },
  ) {
    return this.prisma.npsSurvey.create({
      data: {
        branchId,
        score: data.score,
        comment: data.comment ?? '',
        customerId: data.customerId,
        repairOrderId: data.repairOrderId,
      },
    });
  }

  listReminders(branchId: string) {
    return this.prisma.serviceReminder.findMany({
      where: { branchId },
      orderBy: { dueAt: 'asc' },
      take: 100,
    });
  }

  createReminder(
    branchId: string,
    data: {
      customerId: string;
      vehicleId?: string;
      dueAt: string;
      channel?: string;
      message?: string;
    },
  ) {
    return this.prisma.serviceReminder.create({
      data: {
        branchId,
        customerId: data.customerId,
        vehicleId: data.vehicleId,
        dueAt: new Date(data.dueAt),
        channel: data.channel ?? 'whatsapp',
        message: data.message ?? '',
      },
    });
  }

  async getLoyalty(tenantId: string) {
    return (
      (await this.prisma.loyaltyProgram.findUnique({ where: { tenantId } })) ??
      (await this.prisma.loyaltyProgram.create({
        data: { tenantId },
      }))
    );
  }

  updateLoyalty(
    tenantId: string,
    data: Partial<{ name: string; pointsPerSar: number; isActive: boolean }>,
  ) {
    return this.prisma.loyaltyProgram.upsert({
      where: { tenantId },
      create: {
        tenantId,
        name: data.name ?? 'GarageOne Rewards',
        pointsPerSar: data.pointsPerSar ?? 1,
        isActive: data.isActive ?? true,
      },
      update: data,
    });
  }

  // ----- Integrations -----
  listIntegrations(tenantId: string) {
    return this.prisma.integration.findMany({
      where: { tenantId },
      include: { webhooks: true },
      orderBy: { provider: 'asc' },
    });
  }

  upsertIntegration(
    tenantId: string,
    data: {
      provider: string;
      category: string;
      enabled?: boolean;
      sandboxMode?: boolean;
      credentials?: object;
      healthStatus?: string;
    },
  ) {
    return this.prisma.integration.upsert({
      where: {
        tenantId_provider: { tenantId, provider: data.provider },
      },
      create: {
        tenantId,
        provider: data.provider,
        category: data.category,
        enabled: data.enabled ?? false,
        sandboxMode: data.sandboxMode ?? true,
        credentials: data.credentials ?? {},
        healthStatus: data.healthStatus ?? 'unknown',
      },
      update: {
        category: data.category,
        enabled: data.enabled,
        sandboxMode: data.sandboxMode,
        credentials: data.credentials as never,
        healthStatus: data.healthStatus,
        lastCheckedAt: new Date(),
      },
    });
  }

  listWebhooks(tenantId: string) {
    return this.prisma.webhookEndpoint.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  createWebhook(
    tenantId: string,
    data: {
      url: string;
      events: string[];
      secret?: string;
      integrationId?: string;
    },
  ) {
    return this.prisma.webhookEndpoint.create({
      data: {
        tenantId,
        url: data.url,
        events: data.events,
        secret: data.secret ?? randomBytes(12).toString('hex'),
        integrationId: data.integrationId,
      },
    });
  }

  // ----- Notifications -----
  listTemplates(tenantId: string) {
    return this.prisma.notificationTemplate.findMany({
      where: { tenantId },
      orderBy: { key: 'asc' },
    });
  }

  upsertTemplate(
    tenantId: string,
    data: {
      key: string;
      channel: string;
      subject?: string;
      body: string;
      isActive?: boolean;
    },
  ) {
    return this.prisma.notificationTemplate.upsert({
      where: {
        tenantId_key_channel: {
          tenantId,
          key: data.key,
          channel: data.channel,
        },
      },
      create: {
        tenantId,
        key: data.key,
        channel: data.channel,
        subject: data.subject ?? '',
        body: data.body,
        isActive: data.isActive ?? true,
      },
      update: {
        subject: data.subject,
        body: data.body,
        isActive: data.isActive,
      },
    });
  }

  listAlertRules(tenantId: string) {
    return this.prisma.alertRule.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
  }

  createAlertRule(
    tenantId: string,
    data: {
      name: string;
      eventType: string;
      threshold?: number;
      channels?: string[];
      branchId?: string;
    },
  ) {
    return this.prisma.alertRule.create({
      data: {
        tenantId,
        name: data.name,
        eventType: data.eventType,
        threshold: data.threshold ?? 0,
        channels: data.channels ?? ['push'],
        branchId: data.branchId,
      },
    });
  }

  listNotificationLogs(tenantId: string) {
    return this.prisma.notificationLog.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  broadcast(
    tenantId: string,
    data: { channel: string; recipient: string; subject?: string; body: string },
  ) {
    return this.prisma.notificationLog.create({
      data: {
        tenantId,
        channel: data.channel,
        recipient: data.recipient,
        subject: data.subject ?? '',
        body: data.body,
        status: 'sent',
      },
    });
  }

  // ----- Localization -----
  listTranslations(tenantId: string, locale?: string) {
    return this.prisma.translationOverride.findMany({
      where: { tenantId, ...(locale ? { locale } : {}) },
      orderBy: { key: 'asc' },
    });
  }

  upsertTranslation(
    tenantId: string,
    data: { locale: string; key: string; value: string },
  ) {
    return this.prisma.translationOverride.upsert({
      where: {
        tenantId_locale_key: {
          tenantId,
          locale: data.locale,
          key: data.key,
        },
      },
      create: { tenantId, ...data },
      update: { value: data.value },
    });
  }

  // ----- Reports saved views -----
  listSavedViews(tenantId: string, userId?: string) {
    return this.prisma.savedReportView.findMany({
      where: { tenantId, ...(userId ? { userId } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  createSavedView(data: {
    tenantId: string;
    branchId?: string;
    userId: string;
    name: string;
    reportType: string;
    filters?: object;
    scheduleCron?: string;
    emailTo?: string;
  }) {
    return this.prisma.savedReportView.create({
      data: {
        tenantId: data.tenantId,
        branchId: data.branchId,
        userId: data.userId,
        name: data.name,
        reportType: data.reportType,
        filters: data.filters ?? {},
        scheduleCron: data.scheduleCron ?? '',
        emailTo: data.emailTo ?? '',
      },
    });
  }

  // ----- Privacy / GDPR -----
  listPrivacy(tenantId: string) {
    return this.prisma.privacyRequest.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  createPrivacy(
    tenantId: string,
    data: {
      type: string;
      subjectName: string;
      subjectEmail?: string;
      subjectMobile?: string;
      branchId?: string;
      notes?: string;
    },
  ) {
    return this.prisma.privacyRequest.create({
      data: {
        tenantId,
        type: data.type,
        subjectName: data.subjectName,
        subjectEmail: data.subjectEmail ?? '',
        subjectMobile: data.subjectMobile ?? '',
        branchId: data.branchId,
        notes: data.notes ?? '',
      },
    });
  }

  completePrivacy(id: string, status: 'completed' | 'rejected') {
    return this.prisma.privacyRequest.update({
      where: { id },
      data: { status, completedAt: new Date() },
    });
  }

  // ----- Sessions / API keys / impersonation -----
  listSessions(userId?: string) {
    return this.prisma.userSession.findMany({
      where: {
        revoked: false,
        ...(userId ? { userId } : {}),
        expiresAt: { gt: new Date() },
      },
      orderBy: { lastSeenAt: 'desc' },
      take: 100,
    });
  }

  revokeSession(id: string) {
    return this.prisma.userSession.update({
      where: { id },
      data: { revoked: true },
    });
  }

  async createApiKey(
    tenantId: string,
    data: { name: string; scopes?: string[] },
  ) {
    const raw = `go_${randomBytes(24).toString('hex')}`;
    const keyHash = createHash('sha256').update(raw).digest('hex');
    const row = await this.prisma.apiCredential.create({
      data: {
        tenantId,
        name: data.name,
        keyPrefix: raw.slice(0, 10),
        keyHash,
        scopes: data.scopes ?? ['read'],
      },
    });
    return { ...row, apiKey: raw };
  }

  listApiKeys(tenantId: string) {
    return this.prisma.apiCredential.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        revoked: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });
  }

  revokeApiKey(id: string) {
    return this.prisma.apiCredential.update({
      where: { id },
      data: { revoked: true },
    });
  }

  async impersonate(
    actorUserId: string,
    targetUserId: string,
    reason: string,
  ) {
    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });
    if (!target) throw new NotFoundException('Target user not found');
    const log = await this.prisma.impersonationLog.create({
      data: { actorUserId, targetUserId, reason },
    });
    return { log, targetUserId: target.id, targetEmail: target.email };
  }

  // ----- Mobile sync -----
  listDevices(tenantId: string) {
    return this.prisma.mobileDevice.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  registerDevice(
    tenantId: string,
    data: {
      deviceId: string;
      platform?: string;
      appVersion?: string;
      userId?: string;
      branchId?: string;
    },
  ) {
    return this.prisma.mobileDevice.upsert({
      where: {
        tenantId_deviceId: { tenantId, deviceId: data.deviceId },
      },
      create: {
        tenantId,
        deviceId: data.deviceId,
        platform: data.platform ?? 'android',
        appVersion: data.appVersion ?? '',
        userId: data.userId,
        branchId: data.branchId,
      },
      update: {
        platform: data.platform,
        appVersion: data.appVersion,
        lastSyncAt: new Date(),
        revoked: false,
      },
    });
  }

  revokeDevice(id: string) {
    return this.prisma.mobileDevice.update({
      where: { id },
      data: { revoked: true },
    });
  }

  listConflicts(tenantId: string) {
    return this.prisma.syncConflict.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  resolveConflict(
    id: string,
    resolution: 'server_wins' | 'client_wins' | 'merged',
  ) {
    return this.prisma.syncConflict.update({
      where: { id },
      data: { resolution, resolvedAt: new Date() },
    });
  }

  // ----- Platform ops -----
  listJobs(tenantId?: string) {
    return this.prisma.backgroundJob.findMany({
      where: tenantId ? { tenantId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  listReleases() {
    return this.prisma.appRelease.findMany({ orderBy: { createdAt: 'desc' } });
  }

  createRelease(data: {
    platform: string;
    version: string;
    forceUpdate?: boolean;
    notes?: string;
    rolloutPct?: number;
  }) {
    return this.prisma.appRelease.create({
      data: {
        platform: data.platform,
        version: data.version,
        forceUpdate: data.forceUpdate ?? false,
        notes: data.notes ?? '',
        rolloutPct: data.rolloutPct ?? 100,
      },
    });
  }

  async health() {
    let dbOk = false;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbOk = true;
    } catch {
      dbOk = false;
    }
    await this.prisma.systemHealthSnapshot.create({
      data: {
        component: 'database',
        status: dbOk ? 'ok' : 'down',
        detail: dbOk ? 'PostgreSQL reachable' : 'DB unreachable',
      },
    });
    return {
      status: dbOk ? 'ok' : 'degraded',
      version: '1.0.0',
      checkedAt: new Date().toISOString(),
      components: {
        api: 'ok',
        database: dbOk ? 'ok' : 'down',
        realtime: 'ok',
      },
    };
  }

  async ensureDefaults(tenantId: string, branchId: string) {
    const planCount = await this.prisma.subscriptionPlan.count();
    if (planCount === 0) {
      await this.prisma.subscriptionPlan.createMany({
        data: [
          {
            code: 'starter',
            name: 'Starter',
            description: 'Single location starter plan',
            priceMonthly: 299,
            maxUsers: 10,
            maxVehicles: 200,
            maxLocations: 1,
            features: ['operations', 'parts', 'reports'],
          },
          {
            code: 'professional',
            name: 'Professional',
            description: 'Multi-location with accounting & HR',
            priceMonthly: 799,
            maxUsers: 50,
            maxVehicles: 2000,
            maxLocations: 5,
            features: [
              'operations',
              'parts',
              'accounting',
              'hr',
              'crm',
              'reports',
              'integrations',
            ],
          },
          {
            code: 'enterprise',
            name: 'Enterprise',
            description: 'Full platform with SSO and custom limits',
            priceMonthly: 1999,
            maxUsers: 500,
            maxVehicles: 50000,
            maxLocations: 50,
            features: ['all'],
          },
        ],
      });
    }

    await this.prisma.tenantSettings.upsert({
      where: { tenantId },
      create: { tenantId },
      update: {},
    });

    const accountCount = await this.prisma.chartAccount.count({
      where: { tenantId },
    });
    if (accountCount === 0) {
      await this.prisma.chartAccount.createMany({
        data: [
          { tenantId, code: '1000', name: 'Cash', type: 'asset' },
          { tenantId, code: '1100', name: 'Accounts Receivable', type: 'asset' },
          { tenantId, code: '2000', name: 'Accounts Payable', type: 'liability' },
          { tenantId, code: '4000', name: 'Service Revenue', type: 'revenue' },
          { tenantId, code: '4100', name: 'Parts Revenue', type: 'revenue' },
          { tenantId, code: '5000', name: 'Parts COGS', type: 'expense' },
          { tenantId, code: '5100', name: 'Labor Cost', type: 'expense' },
        ],
      });
    }

    const laborCount = await this.prisma.laborCatalogItem.count({
      where: { branchId },
    });
    if (laborCount === 0) {
      await this.prisma.laborCatalogItem.createMany({
        data: [
          {
            branchId,
            code: 'OIL-CHG',
            name: 'Oil change',
            category: 'routine',
            durationMin: 45,
            laborRate: 120,
          },
          {
            branchId,
            code: 'BRAKE-INSP',
            name: 'Brake inspection',
            category: 'brakes',
            durationMin: 60,
            laborRate: 150,
          },
          {
            branchId,
            code: 'DIAG',
            name: 'Full diagnostics',
            category: 'diagnostics',
            durationMin: 90,
            laborRate: 200,
          },
        ],
      });
    }

    const tplCount = await this.prisma.inspectionTemplate.count({
      where: { branchId },
    });
    if (tplCount === 0) {
      await this.prisma.inspectionTemplate.create({
        data: {
          branchId,
          name: 'Standard DVI',
          description: 'Pre-service digital vehicle inspection',
          areas: [
            'Exterior',
            'Tires',
            'Brakes',
            'Engine bay',
            'Undercarriage',
            'Interior',
            'Battery',
            'Lights',
          ],
        },
      });
    }

    const integCount = await this.prisma.integration.count({
      where: { tenantId },
    });
    if (integCount === 0) {
      await this.prisma.integration.createMany({
        data: [
          {
            tenantId,
            provider: 'stripe',
            category: 'payment',
            sandboxMode: true,
          },
          {
            tenantId,
            provider: 'whatsapp_cloud',
            category: 'messaging',
            sandboxMode: true,
          },
          {
            tenantId,
            provider: 'quickbooks',
            category: 'accounting',
            sandboxMode: true,
          },
        ],
      });
    }

    void isoDate;
  }
}
