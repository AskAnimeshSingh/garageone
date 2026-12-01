/**
 * One-off upgrade for the two-portal model:
 * - creates the GarageOne Platform (seller) tenant + Platform HQ branch
 * - moves superadmin@gmail.com to PLATFORM_ADMIN on the platform tenant
 * - backfills owner/subscription fields on existing workshop tenants
 *
 * Safe to run more than once (idempotent).
 *
 * Usage (from api/):
 *   npx tsx prisma/upgrade-platform.ts
 */
import 'dotenv/config';
import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { ROLE_PERMISSIONS } from '../src/common/rbac/permissions';

const prisma = new PrismaClient();

async function main() {
  const now = new Date();
  const defaultEnd = new Date('2099-12-31');

  // 1. Platform seller tenant
  let platform = await prisma.tenant.findFirst({ where: { isPlatform: true } });
  if (!platform) {
    platform = await prisma.tenant.create({
      data: {
        name: 'GarageOne Platform',
        companyName: 'GarageOne',
        ownerName: 'GarageOne Platform',
        ownerEmail: 'superadmin@gmail.com',
        status: 'active',
        planCode: 'enterprise',
        isPlatform: true,
        subscriptionStartedAt: now,
        subscriptionEndsAt: defaultEnd,
        maxUsers: 50,
        maxVehicles: 0,
        maxLocations: 0,
      },
    });
    console.log('Created platform tenant', platform.id);
  } else {
    await prisma.tenant.update({
      where: { id: platform.id },
      data: {
        isPlatform: true,
        status: 'active',
        subscriptionEndsAt: platform.subscriptionEndsAt ?? defaultEnd,
        subscriptionStartedAt: platform.subscriptionStartedAt ?? now,
      },
    });
    console.log('Platform tenant exists', platform.id);
  }

  let platformBranch = await prisma.branch.findFirst({
    where: { tenantId: platform.id, code: 'HQ' },
  });
  if (!platformBranch) {
    platformBranch = await prisma.branch.create({
      data: {
        tenantId: platform.id,
        name: 'Platform HQ',
        code: 'HQ',
        city: '',
        bayCount: 0,
      },
    });
    console.log('Created platform branch', platformBranch.id);
  }

  // 2. Platform settings + branding
  await prisma.tenantSettings.upsert({
    where: { tenantId: platform.id },
    create: { tenantId: platform.id },
    update: {},
  });
  const platformConfig = await prisma.systemConfig.findUnique({
    where: { tenantId: platform.id },
  });
  if (!platformConfig) {
    await prisma.systemConfig.create({
      data: {
        tenantId: platform.id,
        appName: 'GarageOne',
        tagline: 'Workshop Management SaaS',
        primaryColor: '#3075D4',
        supportEmail: 'support@garageone.local',
        mailFromName: 'GarageOne',
      },
    });
  }

  // 3. Platform Admin system role
  let platformRole = await prisma.role.findFirst({
    where: { tenantId: platform.id, key: UserRole.PLATFORM_ADMIN },
  });
  if (!platformRole) {
    platformRole = await prisma.role.create({
      data: {
        tenantId: platform.id,
        key: UserRole.PLATFORM_ADMIN,
        name: 'Platform Admin',
        description: 'GarageOne seller staff — Super Panel only',
        permissions: ['platform:admin'],
        isSystem: true,
        isActive: true,
      },
    });
    console.log('Created Platform Admin role', platformRole.id);
  }

  // 4. Move the protected seller account into the platform tenant
  const superadmin = await prisma.user.findUnique({
    where: { email: 'superadmin@gmail.com' },
  });
  const sellerPasswordHash = superadmin?.passwordHash;
  if (superadmin) {
    await prisma.user.update({
      where: { id: superadmin.id },
      data: {
        role: UserRole.PLATFORM_ADMIN,
        roleId: platformRole.id,
        tenantId: platform.id,
        branchId: platformBranch.id,
        name: superadmin.name === 'Owner Super Admin' ? 'Platform Admin' : superadmin.name,
        passwordHash: superadmin.passwordHash,
      },
    });
    console.log('Moved superadmin@gmail.com to Platform Admin');
  } else {
    const passwordHash = await bcrypt.hash('password', 10);
    await prisma.user.create({
      data: {
        email: 'superadmin@gmail.com',
        passwordHash,
        name: 'Platform Admin',
        role: UserRole.PLATFORM_ADMIN,
        roleId: platformRole.id,
        tenantId: platform.id,
        branchId: platformBranch.id,
      },
    });
    console.log('Created superadmin@gmail.com as Platform Admin');
  }

  // 5. Backfill existing workshop owners
  const workshopTenants = await prisma.tenant.findMany({
    where: { isPlatform: false },
  });
  for (const tenant of workshopTenants) {
    const owner = await prisma.user.findFirst({
      where: { tenantId: tenant.id, role: UserRole.SUPER_ADMIN },
      orderBy: { createdAt: 'asc' },
    });
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        companyName: tenant.companyName || tenant.name,
        ownerName: tenant.ownerName || owner?.name || '',
        ownerEmail: tenant.ownerEmail || owner?.email || '',
        ownerPhone: tenant.ownerPhone || '',
        subscriptionStartedAt: tenant.subscriptionStartedAt ?? now,
        subscriptionEndsAt:
          tenant.subscriptionEndsAt ??
          new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000),
        status: tenant.status === 'deleted' ? tenant.status : tenant.status || 'active',
      },
    });

    const events = await prisma.subscriptionEvent.count({
      where: { tenantId: tenant.id },
    });
    if (events === 0) {
      await prisma.subscriptionEvent.create({
        data: {
          tenantId: tenant.id,
          action: 'created',
          planCode: tenant.planCode,
          startsAt: tenant.subscriptionStartedAt ?? now,
          endsAt:
            tenant.subscriptionEndsAt ??
            new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000),
          note: 'Backfilled by platform upgrade',
        },
      });
    }
  }

  // 6. Refresh system role permission matrices from code.
  const roleNames: Partial<Record<UserRole, string>> = {
    PLATFORM_ADMIN: 'Platform Admin',
    SUPER_ADMIN: 'Workshop Owner',
    GARAGE_OWNER: 'Workshop in-charge',
    SERVICE_ADVISOR: 'Service Advisor',
    CONTROLLER: 'Workshop Controller',
    RECEPTIONIST: 'Receptionist',
    CRM_EXECUTIVE: 'CRM & Marketing executive',
    PARTS_MANAGER: 'Parts & Purchasing In-Charge',
    PARTS_ADVISOR: 'Workshop Parts advisor',
    PARTS_COUNTER: 'Parts Counter Sales Advisor',
    ACCOUNTANT: 'Accountant / Cashier',
    HR_ADMIN: 'HR',
    TECHNICIAN: 'Technician',
    QC_TESTER: 'QC Tester',
  };

  for (const tenant of [...workshopTenants, platform]) {
    const keys = tenant.isPlatform
      ? [UserRole.PLATFORM_ADMIN]
      : (Object.keys(ROLE_PERMISSIONS) as UserRole[]).filter(
          (key) => key !== UserRole.PLATFORM_ADMIN && key !== UserRole.CUSTOM,
        );
    for (const key of keys) {
      const permissions = ROLE_PERMISSIONS[key] ?? [];
      const existing = await prisma.role.findFirst({
        where: { tenantId: tenant.id, key },
      });
      if (existing) {
        await prisma.role.update({
          where: { id: existing.id },
          data: {
            ...(roleNames[key] ? { name: roleNames[key]! } : {}),
            permissions: [...permissions],
            isSystem: true,
            isActive: true,
          },
        });
      } else if (roleNames[key]) {
        await prisma.role.create({
          data: {
            tenantId: tenant.id,
            key,
            name: roleNames[key]!,
            permissions: [...permissions],
            isSystem: true,
            isActive: true,
          },
        });
      }
    }
  }

  console.log(`Backfilled ${workshopTenants.length} workshop owner tenant(s).`);
  console.log('Refreshed system role permissions.');

  // 7. Any workshop that has no owner gets one. This covers the seller account
  //    moving to the platform tenant, including a retry after that move already happened.
  const seller = await prisma.user.findUnique({
    where: { email: 'superadmin@gmail.com' },
  });
  const ownerPasswordHash = sellerPasswordHash || seller?.passwordHash;
  if (ownerPasswordHash) {
    const workshops = await prisma.tenant.findMany({ where: { isPlatform: false } });
    for (const workshop of workshops) {
      const stillHasOwner = await prisma.user.findFirst({
        where: { tenantId: workshop.id, role: UserRole.SUPER_ADMIN, isActive: true },
      });
      if (stillHasOwner) continue;
      const ownerRole = await prisma.role.findFirst({
        where: { tenantId: workshop.id, key: UserRole.SUPER_ADMIN },
      });
      const branch = await prisma.branch.findFirst({
        where: { tenantId: workshop.id },
        orderBy: { name: 'asc' },
      });
      if (!ownerRole || !branch) continue;
      const email = 'owner@garageone.com';
      const existing = await prisma.user.findUnique({ where: { email } });
      if (!existing) {
        await prisma.user.create({
          data: {
            email,
            passwordHash: ownerPasswordHash,
            name: workshop.ownerName || 'GarageOne Owner',
            role: UserRole.SUPER_ADMIN,
            roleId: ownerRole.id,
            tenantId: workshop.id,
            branchId: branch.id,
          },
        });
        console.log(`Created ${email} as Workshop Owner for ${workshop.name}`);
      }
      await prisma.tenant.update({
        where: { id: workshop.id },
        data: {
          ownerEmail: email,
          ownerName: workshop.ownerName || 'GarageOne Owner',
        },
      });
    }
  }

  console.log('Platform upgrade complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
