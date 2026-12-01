import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { isoDate } from '../common/enum.util';
import { subscriptionState } from '../common/tenant-access';
import { PrismaService } from '../prisma/prisma.service';
import type { RequestUser } from '../auth/auth.types';
import { RolesService } from '../roles/roles.service';

type SubscriptionAction = 'renew' | 'upgrade' | 'downgrade' | 'suspend' | 'reactivate';

/** Date-only inputs (YYYY-MM-DD) stay valid through the chosen calendar day. */
function subscriptionEndDate(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T23:59:59.999Z`);
  }
  return new Date(value);
}

@Injectable()
export class PlatformService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roles: RolesService,
  ) {}

  /** Commercial Super Panel dashboard — no garage operational KPIs. */
  async commercialOverview() {
    const [owners, plans, workshopCount, activeWorkshopCount] =
      await Promise.all([
        this.prisma.tenant.findMany({
          where: { isPlatform: false },
          select: {
            id: true,
            name: true,
            companyName: true,
            ownerName: true,
            ownerEmail: true,
            status: true,
            planCode: true,
            isPlatform: true,
            suspendedReason: true,
            subscriptionEndsAt: true,
            createdAt: true,
            _count: { select: { branches: true, users: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.subscriptionPlan.findMany({ orderBy: { priceMonthly: 'asc' } }),
        this.prisma.branch.count({ where: { tenant: { isPlatform: false } } }),
        this.prisma.branch.count({
          where: { isActive: true, tenant: { isPlatform: false } },
        }),
      ]);

    const now = Date.now();
    const thirtyDays = now + 30 * 24 * 60 * 60 * 1000;
    const stateOf = (o: (typeof owners)[number]) => subscriptionState(o);

    const planMix = plans.map((plan) => ({
      code: plan.code,
      name: plan.name,
      owners: owners.filter((o) => o.planCode === plan.code).length,
      priceMonthly: plan.priceMonthly,
    }));

    const renewals = owners.filter((o) => {
      if (!o.subscriptionEndsAt) return false;
      const end = o.subscriptionEndsAt.getTime();
      return end >= now && end <= thirtyDays;
    });

    return {
      owners: owners.length,
      activeOwners: owners.filter((o) => stateOf(o) === 'active').length,
      suspendedOwners: owners.filter((o) => stateOf(o) === 'suspended').length,
      expiredOwners: owners.filter((o) => stateOf(o) === 'expired').length,
      workshops: workshopCount,
      activeWorkshops: activeWorkshopCount,
      renewalsDue: renewals.length,
      planMix,
      recentOwners: owners.slice(0, 5).map((o) => ({
        id: o.id,
        name: o.companyName || o.name,
        ownerName: o.ownerName,
        ownerEmail: o.ownerEmail,
        planCode: o.planCode,
        status: o.status,
        subscriptionState: stateOf(o),
        subscriptionEndsAt: o.subscriptionEndsAt,
        workshops: o._count.branches,
        users: o._count.users,
        createdAt: o.createdAt,
      })),
    };
  }

  // ----- Owners (Workshop Owner = Tenant) -----
  async listOwners() {
    const rows = await this.prisma.tenant.findMany({
      where: { isPlatform: false },
      include: {
        _count: { select: { branches: true, users: true } },
        subscriptionEvents: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((t) => this.mapOwner(t));
  }

  async getOwner(id: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id, isPlatform: false },
      include: {
        branches: { orderBy: { name: 'asc' } },
        _count: { select: { branches: true, users: true } },
      },
    });
    if (!tenant) throw new NotFoundException('Owner not found');
    return this.mapOwner(tenant);
  }

  async createOwner(input: {
    companyName: string;
    ownerName: string;
    ownerEmail: string;
    ownerPassword: string;
    ownerPhone?: string;
    planCode?: string;
    currency?: string;
    language?: string;
    timezone?: string;
    subscriptionEndsAt?: string;
    notes?: string;
  }) {
    const email = input.ownerEmail.toLowerCase().trim();
    if (!input.companyName?.trim()) {
      throw new BadRequestException('Company / garage name is required');
    }
    if (!input.ownerName?.trim()) {
      throw new BadRequestException('Owner name is required');
    }
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new ConflictException('Owner email already registered');

    const plan = await this.resolvePlan(input.planCode);
    const now = new Date();
    const endsAt = input.subscriptionEndsAt
      ? subscriptionEndDate(input.subscriptionEndsAt)
      : new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(endsAt.getTime())) {
      throw new BadRequestException('Invalid subscription end date');
    }

    const tenant = await this.prisma.tenant.create({
      data: {
        name: input.companyName.trim(),
        companyName: input.companyName.trim(),
        ownerName: input.ownerName.trim(),
        ownerEmail: email,
        ownerPhone: input.ownerPhone?.trim() ?? '',
        status: 'active',
        planCode: plan?.code ?? 'starter',
        currency: input.currency ?? 'SAR',
        language: input.language ?? 'en',
        timezone: input.timezone ?? 'Asia/Riyadh',
        maxUsers: plan?.maxUsers ?? 25,
        maxVehicles: plan?.maxVehicles ?? 500,
        maxLocations: plan?.maxLocations ?? 3,
        subscriptionStartedAt: now,
        subscriptionEndsAt: endsAt,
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
    await this.prisma.tenantSettings.create({ data: { tenantId: tenant.id } });
    await this.prisma.systemConfig.create({
      data: { tenantId: tenant.id, appName: input.companyName.trim() },
    });
    await this.roles.ensureSystemRoles(tenant.id);
    const ownerRole = await this.prisma.role.findFirst({
      where: { tenantId: tenant.id, key: UserRole.SUPER_ADMIN },
    });
    const passwordHash = await bcrypt.hash(input.ownerPassword, 10);
    await this.prisma.user.create({
      data: {
        email,
        name: input.ownerName.trim(),
        passwordHash,
        role: UserRole.SUPER_ADMIN,
        roleId: ownerRole?.id,
        tenantId: tenant.id,
        branchId: branch.id,
      },
    });
    await this.prisma.subscriptionEvent.create({
      data: {
        tenantId: tenant.id,
        action: 'created',
        planCode: tenant.planCode,
        startsAt: now,
        endsAt,
        note: input.notes ?? 'Owner onboarded from Super Panel',
      },
    });
    await this.ensureDefaults(tenant.id, branch.id);
    return this.getOwner(tenant.id);
  }

  async updateOwner(
    id: string,
    data: {
      companyName?: string;
      ownerName?: string;
      ownerEmail?: string;
      ownerPhone?: string;
      status?: string;
      planCode?: string;
      subscriptionEndsAt?: string | null;
      subscriptionStartedAt?: string | null;
      suspendedReason?: string;
      currency?: string;
      language?: string;
      timezone?: string;
      maxUsers?: number;
      maxVehicles?: number;
      maxLocations?: number;
    },
  ) {
    const existing = await this.prisma.tenant.findFirst({
      where: { id, isPlatform: false },
    });
    if (!existing) throw new NotFoundException('Owner not found');

    let planLimits: {
      planCode?: string;
      maxUsers?: number;
      maxVehicles?: number;
      maxLocations?: number;
    } = {};
    if (data.planCode && data.planCode !== existing.planCode) {
      const plan = await this.resolvePlan(data.planCode);
      if (!plan) throw new BadRequestException('Plan not found');
      await this.assertPlanFitsUsage(id, plan);
      planLimits = {
        planCode: plan.code,
        maxUsers: plan.maxUsers,
        maxVehicles: plan.maxVehicles,
        maxLocations: plan.maxLocations,
      };
    }

    if (data.ownerEmail && data.ownerEmail.toLowerCase().trim() !== existing.ownerEmail) {
      const email = data.ownerEmail.toLowerCase().trim();
      const taken = await this.prisma.user.findFirst({
        where: { email, NOT: { tenantId: id } },
      });
      if (taken) throw new ConflictException('Owner email already registered');
    }

    await this.prisma.tenant.update({
        where: { id },
        data: {
          ...(data.companyName !== undefined
            ? {
                name: data.companyName.trim(),
                companyName: data.companyName.trim(),
              }
            : {}),
          ...(data.ownerName !== undefined ? { ownerName: data.ownerName.trim() } : {}),
          ...(data.ownerEmail !== undefined
            ? { ownerEmail: data.ownerEmail.toLowerCase().trim() }
            : {}),
          ...(data.ownerPhone !== undefined ? { ownerPhone: data.ownerPhone } : {}),
          ...(data.status !== undefined
            ? {
                status: data.status,
                ...(data.status === 'active' ? { suspendedReason: '' } : {}),
              }
            : {}),
          ...(data.suspendedReason !== undefined
            ? { suspendedReason: data.suspendedReason }
            : {}),
          ...(data.subscriptionEndsAt !== undefined
            ? {
                subscriptionEndsAt: data.subscriptionEndsAt
                  ? subscriptionEndDate(data.subscriptionEndsAt)
                  : null,
              }
            : {}),
          ...(data.subscriptionStartedAt !== undefined
            ? {
                subscriptionStartedAt: data.subscriptionStartedAt
                  ? new Date(data.subscriptionStartedAt)
                  : null,
              }
            : {}),
          ...(data.currency !== undefined ? { currency: data.currency } : {}),
          ...(data.language !== undefined ? { language: data.language } : {}),
          ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
          ...planLimits,
          ...(data.maxUsers !== undefined ? { maxUsers: data.maxUsers } : {}),
          ...(data.maxVehicles !== undefined ? { maxVehicles: data.maxVehicles } : {}),
          ...(data.maxLocations !== undefined
            ? { maxLocations: data.maxLocations }
            : {}),
        },
      });

    // Keep the Owner login account in sync with the commercial contact.
    if (data.ownerEmail !== undefined) {
      const ownerEmail = data.ownerEmail.toLowerCase().trim();
      if (ownerEmail) {
        await this.prisma.user.updateMany({
          where: { tenantId: id, role: UserRole.SUPER_ADMIN },
          data: { email: ownerEmail },
        });
      }
    }
    if (data.ownerName !== undefined) {
      await this.prisma.user.updateMany({
        where: { tenantId: id, role: UserRole.SUPER_ADMIN },
        data: { name: data.ownerName.trim() },
      });
    }

    if (planLimits.planCode) {
      await this.prisma.subscriptionEvent.create({
        data: {
          tenantId: id,
          action: 'plan_changed',
          planCode: planLimits.planCode,
          endsAt: data.subscriptionEndsAt
            ? subscriptionEndDate(data.subscriptionEndsAt)
            : existing.subscriptionEndsAt,
          note: `Plan set to ${planLimits.planCode} from owner edit`,
        },
      });
    }

    return this.getOwner(id);
  }

  async changeSubscription(
    id: string,
    action: SubscriptionAction,
    input: {
      planCode?: string;
      endsAt?: string;
      months?: number;
      amount?: number;
      note?: string;
      actorId?: string;
    } = {},
  ) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id, isPlatform: false },
    });
    if (!tenant) throw new NotFoundException('Owner not found');

    const now = new Date();
    const currentEnd = tenant.subscriptionEndsAt ?? now;
    let nextEnd = currentEnd;
    let nextStatus = tenant.status;
    let reason = tenant.suspendedReason;
    let planCode = tenant.planCode;
    let planLimits: {
      maxUsers?: number;
      maxVehicles?: number;
      maxLocations?: number;
    } = {};

    if (action === 'renew') {
      const base = currentEnd.getTime() > now.getTime() ? currentEnd : now;
      const months = input.months ?? 12;
      nextEnd = input.endsAt
        ? subscriptionEndDate(input.endsAt)
        : new Date(
            base.getFullYear(),
            base.getMonth() + months,
            base.getDate(),
            23,
            59,
            59,
            999,
          );
      nextStatus = 'active';
      reason = '';
    } else if (action === 'upgrade' || action === 'downgrade') {
      if (currentEnd.getTime() < now.getTime()) {
        throw new BadRequestException(
          'Subscription has expired — renew it before changing the plan.',
        );
      }
      const plan = await this.resolvePlan(input.planCode);
      if (!plan) throw new BadRequestException('Plan not found');
      await this.assertPlanFitsUsage(id, plan);
      planCode = plan.code;
      planLimits = {
        maxUsers: plan.maxUsers,
        maxVehicles: plan.maxVehicles,
        maxLocations: plan.maxLocations,
      };
      nextStatus = 'active';
      reason = '';
    } else if (action === 'suspend') {
      nextStatus = 'suspended';
      reason = input.note ?? 'Suspended from Super Panel';
    } else if (action === 'reactivate') {
      if (currentEnd.getTime() < now.getTime() && !input.endsAt) {
        throw new BadRequestException(
          'Subscription has expired — renew it instead of reactivating.',
        );
      }
      nextStatus = 'active';
      reason = '';
      if (input.endsAt) nextEnd = subscriptionEndDate(input.endsAt);
    } else {
      throw new BadRequestException('Unsupported subscription action');
    }

    if (Number.isNaN(nextEnd.getTime())) {
      throw new BadRequestException('Invalid subscription end date');
    }

    await this.prisma.$transaction([
      this.prisma.tenant.update({
        where: { id },
        data: {
          status: nextStatus,
          suspendedReason: reason,
          planCode,
          subscriptionEndsAt: nextEnd,
          ...planLimits,
        },
      }),
      this.prisma.subscriptionEvent.create({
        data: {
          tenantId: id,
          action,
          planCode,
          amount: input.amount ?? 0,
          startsAt: now,
          endsAt: nextEnd,
          note: input.note ?? '',
          actorId: input.actorId,
        },
      }),
    ]);
    return this.getOwner(id);
  }

  listSubscriptionHistory(tenantId: string) {
    return this.prisma.subscriptionEvent.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  // ----- Workshops across all owners -----
  async listAllWorkshops(tenantId?: string) {
    const rows = await this.prisma.branch.findMany({
      where: {
        tenant: { isPlatform: false },
        ...(tenantId ? { tenantId } : {}),
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            companyName: true,
            planCode: true,
            status: true,
          },
        },
        _count: { select: { users: true } },
      },
      orderBy: [{ tenantId: 'asc' }, { name: 'asc' }],
    });
    return rows;
  }

  async createWorkshop(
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
    const tenant = await this.prisma.tenant.findFirst({
      where: { id: tenantId, isPlatform: false },
    });
    if (!tenant) throw new NotFoundException('Owner not found');
    if (!data.name?.trim()) throw new BadRequestException('Workshop name is required');
    const count = await this.prisma.branch.count({ where: { tenantId } });
    if (count >= tenant.maxLocations) {
      throw new BadRequestException(
        `Workshop limit reached for this plan (${tenant.maxLocations}). Upgrade the owner plan first.`,
      );
    }
    return this.prisma.branch.create({
      data: {
        tenantId,
        name: data.name.trim(),
        code: data.code ?? '',
        address: data.address ?? '',
        city: data.city ?? '',
        phone: data.phone ?? '',
        bayCount: data.bayCount ?? 4,
      },
    });
  }

  async updateWorkshop(
    id: string,
    data: Partial<{
      name: string;
      code: string;
      address: string;
      city: string;
      phone: string;
      bayCount: number;
      isActive: boolean;
    }>,
  ) {
    const existing = await this.prisma.branch.findFirst({
      where: { id, tenant: { isPlatform: false } },
    });
    if (!existing) throw new NotFoundException('Workshop not found');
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
      },
    });
  }

  // ----- Platform (seller) users -----
  async listPlatformUsers() {
    const rows = await this.prisma.user.findMany({
      where: { tenant: { isPlatform: true } },
      include: { branch: true, roleDefinition: true, tenant: true },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      roleName: u.roleDefinition?.name ?? null,
      branchId: u.branchId,
      branchName: u.branch.name,
      isActive: u.isActive,
      twoFactorEnabled: u.twoFactorEnabled,
      createdAt: u.createdAt,
    }));
  }

  async createPlatformUser(input: {
    email: string;
    name: string;
    password: string;
  }) {
    const email = input.email.toLowerCase().trim();
    if (!input.name?.trim()) throw new BadRequestException('Name is required');
    if (!input.password || input.password.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters');
    }
    const tenant = await this.platformTenant();
    const branch = await this.prisma.branch.findFirst({
      where: { tenantId: tenant.id },
      orderBy: { name: 'asc' },
    });
    if (!branch) throw new BadRequestException('Platform tenant has no branch');
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new ConflictException('Email already registered');
    await this.roles.ensureSystemRoles(tenant.id);
    const role = await this.prisma.role.findFirst({
      where: { tenantId: tenant.id, key: UserRole.PLATFORM_ADMIN },
    });
    const passwordHash = await bcrypt.hash(input.password, 10);
    const row = await this.prisma.user.create({
      data: {
        email,
        name: input.name.trim(),
        passwordHash,
        role: UserRole.PLATFORM_ADMIN,
        roleId: role?.id,
        tenantId: tenant.id,
        branchId: branch.id,
      },
    });
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      isActive: row.isActive,
      createdAt: row.createdAt,
    };
  }

  async updatePlatformUser(
    id: string,
    data: { name?: string; email?: string; password?: string; isActive?: boolean },
    actorId?: string,
  ) {
    const user = await this.prisma.user.findFirst({
      where: { id, tenant: { isPlatform: true } },
    });
    if (!user) throw new NotFoundException('Platform user not found');
    if (actorId && actorId === id && data.isActive === false) {
      throw new BadRequestException('You cannot deactivate your own account');
    }
    if (data.email && data.email.toLowerCase().trim() !== user.email) {
      const email = data.email.toLowerCase().trim();
      const taken = await this.prisma.user.findUnique({ where: { email } });
      if (taken) throw new ConflictException('Email already registered');
    }
    const passwordHash = data.password
      ? await bcrypt.hash(data.password, 10)
      : undefined;
    return this.prisma.user.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.email !== undefined
          ? { email: data.email.toLowerCase().trim() }
          : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        isActive: true,
        createdAt: true,
      },
    });
  }

  async listPlatformAudit(limit = 100) {
    const tenant = await this.platformTenant();
    return this.prisma.auditLog.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 500),
      include: { user: { select: { id: true, email: true, name: true } } },
    });
  }

  private async platformTenant() {
    const tenant = await this.prisma.tenant.findFirst({
      where: { isPlatform: true },
    });
    if (!tenant) {
      throw new BadRequestException(
        'Platform tenant is not initialised. Run the platform bootstrap script.',
      );
    }
    return tenant;
  }

  private async resolvePlan(code?: string) {
    const plan = code
      ? await this.prisma.subscriptionPlan.findUnique({ where: { code } })
      : await this.prisma.subscriptionPlan.findFirst({
          where: { isActive: true },
          orderBy: { priceMonthly: 'asc' },
        });
    if (plan && !plan.isActive) {
      throw new BadRequestException(`Plan "${plan.code}" is inactive`);
    }
    return plan;
  }

  private mapOwner(t: {
    id: string;
    name: string;
    companyName?: string;
    ownerName?: string;
    ownerEmail?: string;
    ownerPhone?: string;
    status: string;
    planCode: string;
    isPlatform: boolean;
    suspendedReason: string;
    subscriptionEndsAt: Date | null;
    subscriptionStartedAt?: Date | null;
    currency?: string;
    language?: string;
    timezone?: string;
    demoMode?: boolean;
    maxUsers?: number;
    maxVehicles?: number;
    maxLocations?: number;
    createdAt?: Date;
    _count?: { branches: number; users: number };
    subscriptionEvents?: Array<{
      action: string;
      planCode: string;
      amount: number;
      createdAt: Date;
      note: string;
    }>;
  }) {
    return {
      id: t.id,
      name: t.companyName || t.name,
      companyName: t.companyName || t.name,
      ownerName: t.ownerName ?? '',
      ownerEmail: t.ownerEmail ?? '',
      ownerPhone: t.ownerPhone ?? '',
      status: t.status,
      planCode: t.planCode,
      subscriptionState: subscriptionState(t),
      subscriptionStartedAt: t.subscriptionStartedAt ?? null,
      subscriptionEndsAt: t.subscriptionEndsAt,
      suspendedReason: t.suspendedReason,
      currency: t.currency ?? 'SAR',
      language: t.language ?? 'en',
      timezone: t.timezone ?? 'Asia/Riyadh',
      demoMode: t.demoMode ?? false,
      maxUsers: t.maxUsers ?? 0,
      maxVehicles: t.maxVehicles ?? 0,
      maxLocations: t.maxLocations ?? 0,
      workshops: t._count?.branches ?? 0,
      users: t._count?.users ?? 0,
      createdAt: t.createdAt ?? null,
      lastEvent: t.subscriptionEvents?.[0] ?? null,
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
    await this.roles.ensureSystemRoles(tenant.id);
    const ownerRole = await this.prisma.role.findFirst({
      where: { tenantId: tenant.id, key: UserRole.SUPER_ADMIN },
    });
    await this.prisma.user.create({
      data: {
        email: input.adminEmail,
        name: input.adminName,
        passwordHash: input.adminPasswordHash,
        role: UserRole.SUPER_ADMIN,
        roleId: ownerRole?.id,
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
    return this.createWorkshop(tenantId, data);
  }

  private async assertPlanFitsUsage(
    tenantId: string,
    plan: { code: string; maxUsers: number; maxVehicles: number; maxLocations: number },
  ) {
    const [users, workshops, vehicles] = await Promise.all([
      this.prisma.user.count({ where: { tenantId, isActive: true } }),
      this.prisma.branch.count({ where: { tenantId } }),
      this.prisma.vehicle.count({
        where: { deletedAt: null, branch: { tenantId } },
      }),
    ]);
    const problems: string[] = [];
    if (users > plan.maxUsers) {
      problems.push(`${users} active users > plan limit ${plan.maxUsers}`);
    }
    if (workshops > plan.maxLocations) {
      problems.push(`${workshops} workshops > plan limit ${plan.maxLocations}`);
    }
    if (vehicles > plan.maxVehicles) {
      problems.push(`${vehicles} vehicles > plan limit ${plan.maxVehicles}`);
    }
    if (problems.length) {
      throw new BadRequestException(
        `Cannot apply plan ${plan.code}: ${problems.join('; ')}. Reduce usage or choose a larger plan.`,
      );
    }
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

  async upsertPlan(data: {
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
    const allowed = new Set([
      'all',
      'operations',
      'parts',
      'accounting',
      'hr',
      'crm',
      'reports',
    ]);
    const features = (data.features ?? [])
      .map((f) => f.trim().toLowerCase())
      .filter((f) => allowed.has(f));
    if (data.features?.length && !features.length) {
      throw new BadRequestException(
        'Features must be module keys: operations, parts, accounting, hr, crm, reports, or all',
      );
    }
    const prospective = {
      code: data.code,
      maxUsers: data.maxUsers ?? 10,
      maxVehicles: data.maxVehicles ?? 200,
      maxLocations: data.maxLocations ?? 1,
    };
    const owners = await this.prisma.tenant.findMany({
      where: { planCode: data.code, isPlatform: false },
      select: { id: true, companyName: true, name: true },
    });
    for (const owner of owners) {
      try {
        await this.assertPlanFitsUsage(owner.id, prospective);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'usage exceeds plan';
        throw new BadRequestException(
          `${owner.companyName || owner.name}: ${message}`,
        );
      }
    }
    const saved = await this.prisma.subscriptionPlan.upsert({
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
        features,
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
        features,
        isActive: data.isActive,
      },
    });
    return saved;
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
