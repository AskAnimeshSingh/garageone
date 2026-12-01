import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import type { RequestUser } from '../auth/auth.types';
import {
  PERMISSIONS,
  ROLE_PERMISSIONS,
  type Permission,
} from '../common/rbac/permissions';
import { PrismaService } from '../prisma/prisma.service';

const SYSTEM_ROLE_DEFS: Array<{
  key: UserRole;
  name: string;
  description: string;
}> = [
  {
    key: UserRole.PLATFORM_ADMIN,
    name: 'Platform Admin',
    description: 'GarageOne seller staff — Super Panel only',
  },
  {
    key: UserRole.SUPER_ADMIN,
    name: 'Workshop Owner',
    description: 'Paying customer — all workshops in the owner account',
  },
  {
    key: UserRole.GARAGE_OWNER,
    name: 'Workshop in-charge',
    description: 'Full workshop operations for assigned workshop',
  },
  {
    key: UserRole.SERVICE_ADVISOR,
    name: 'Service Advisor',
    description: 'Front office — customers, bookings, ROs, estimates',
  },
  {
    key: UserRole.CONTROLLER,
    name: 'Workshop Controller',
    description: 'Workshop floor control',
  },
  {
    key: UserRole.RECEPTIONIST,
    name: 'Receptionist',
    description: 'Reception — customers, vehicles, bookings',
  },
  {
    key: UserRole.CRM_EXECUTIVE,
    name: 'CRM & Marketing executive',
    description: 'Leads, campaigns, and customer marketing',
  },
  {
    key: UserRole.PARTS_MANAGER,
    name: 'Parts & Purchasing In-Charge',
    description: 'Parts, suppliers, purchase orders',
  },
  {
    key: UserRole.PARTS_ADVISOR,
    name: 'Workshop Parts advisor',
    description: 'Workshop parts issue and inventory support',
  },
  {
    key: UserRole.PARTS_COUNTER,
    name: 'Parts Counter Sales Advisor',
    description: 'Counter parts sales and customer parts requests',
  },
  {
    key: UserRole.ACCOUNTANT,
    name: 'Accountant / Cashier',
    description: 'Invoicing and payments',
  },
  {
    key: UserRole.HR_ADMIN,
    name: 'HR',
    description: 'Employees and HR',
  },
  {
    key: UserRole.TECHNICIAN,
    name: 'Technician',
    description: 'Workshop technician — job board and assigned repair orders',
  },
  {
    key: UserRole.QC_TESTER,
    name: 'QC Tester',
    description: 'Quality control — inspections and delivery readiness',
  },
];

export function mapRole(row: {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  key: string;
  permissions: string[];
  isSystem: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { users: number };
}) {
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    description: row.description,
    key: row.key || null,
    permissions: row.permissions,
    isSystem: row.isSystem,
    isActive: row.isActive,
    userCount: row._count?.users ?? 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Ensure seeded system roles exist for a tenant (idempotent). */
  async ensureSystemRoles(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { isPlatform: true },
    });
    // Seller tenant gets only Platform Admin; workshop tenants get the 11+ staff roles.
    const defs = tenant?.isPlatform
      ? SYSTEM_ROLE_DEFS.filter((d) => d.key === UserRole.PLATFORM_ADMIN)
      : SYSTEM_ROLE_DEFS.filter((d) => d.key !== UserRole.PLATFORM_ADMIN);
    for (const def of defs) {
      const perms = ROLE_PERMISSIONS[def.key] ?? [];
      const existing = await this.prisma.role.findFirst({
        where: { tenantId, key: def.key },
      });
      if (existing) {
        await this.prisma.role.update({
          where: { id: existing.id },
          data: {
            name: def.name,
            description: def.description,
            permissions: [...perms],
            isSystem: true,
            isActive: true,
          },
        });
      } else {
        await this.prisma.role.create({
          data: {
            tenantId,
            key: def.key,
            name: def.name,
            description: def.description,
            permissions: [...perms],
            isSystem: true,
            isActive: true,
          },
        });
      }
    }

    // Link existing users that still only have enum role
    const systemRoles = await this.prisma.role.findMany({
      where: { tenantId, isSystem: true, key: { not: '' } },
    });
    for (const role of systemRoles) {
      await this.prisma.user.updateMany({
        where: {
          tenantId,
          role: role.key as UserRole,
          roleId: null,
        },
        data: { roleId: role.id },
      });
    }
  }

  async list(actor: RequestUser) {
    await this.ensureSystemRoles(actor.tenantId);
    const rows = await this.prisma.role.findMany({
      where: { tenantId: actor.tenantId },
      include: { _count: { select: { users: true } } },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });
    // Workshop tenants never see the platform seller role.
    // Workshop in-charge also cannot see the Owner role.
    const filtered = rows.filter((r) => {
      if (r.key === UserRole.PLATFORM_ADMIN) return false;
      if (actor.role !== UserRole.SUPER_ADMIN && r.key === UserRole.SUPER_ADMIN) {
        return false;
      }
      return true;
    });
    return filtered.map(mapRole);
  }

  async get(actor: RequestUser, id: string) {
    const row = await this.prisma.role.findFirst({
      where: { id, tenantId: actor.tenantId },
      include: { _count: { select: { users: true } } },
    });
    if (!row) throw new NotFoundException('Role not found');
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      row.key === UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException('Cannot view this role');
    }
    return mapRole(row);
  }

  private assertCanManage(actor: RequestUser) {
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.GARAGE_OWNER
    ) {
      throw new ForbiddenException('Only Super Admin or Workshop Admin can manage roles');
    }
  }

  private sanitizePermissions(
    actor: RequestUser,
    permissions: string[],
  ): Permission[] {
    const allowed = new Set<string>(PERMISSIONS);
    const cleaned = [
      ...new Set(
        permissions
          .map((p) => String(p).trim())
          .filter((p) => allowed.has(p)),
      ),
    ] as Permission[];
    if (!cleaned.length) {
      throw new BadRequestException('Select at least one permission');
    }
    // platform:admin belongs to the seller tenant only — never assignable
    // from the Workshop Panel, even by the Workshop Owner.
    if (actor.role === UserRole.PLATFORM_ADMIN) {
      throw new ForbiddenException('Platform roles are managed in the Super Panel');
    }
    if (actor.role !== UserRole.SUPER_ADMIN) {
      const blocked = new Set([
        'platform:admin',
        'catalog:manage',
        'integrations:manage',
        'notifications:manage',
        'privacy:manage',
      ]);
      return cleaned.filter((p) => !blocked.has(p));
    }
    return cleaned.filter((p) => p !== 'platform:admin');
  }

  async create(
    actor: RequestUser,
    dto: { name: string; description?: string; permissions: string[] },
  ) {
    this.assertCanManage(actor);
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Role name is required');
    const permissions = this.sanitizePermissions(actor, dto.permissions);
    const exists = await this.prisma.role.findFirst({
      where: { tenantId: actor.tenantId, name },
    });
    if (exists) throw new ConflictException('A role with this name already exists');

    const row = await this.prisma.role.create({
      data: {
        tenantId: actor.tenantId,
        name,
        description: dto.description?.trim() || '',
        key: '',
        permissions,
        isSystem: false,
        isActive: true,
      },
      include: { _count: { select: { users: true } } },
    });
    return mapRole(row);
  }

  async update(
    actor: RequestUser,
    id: string,
    dto: {
      name?: string;
      description?: string;
      permissions?: string[];
      isActive?: boolean;
    },
  ) {
    this.assertCanManage(actor);
    const existing = await this.prisma.role.findFirst({
      where: { id, tenantId: actor.tenantId },
    });
    if (!existing) throw new NotFoundException('Role not found');

    if (existing.isSystem) {
      // Allow editing system role permissions/name description for tenant customization
      // but not deleting or renaming key
      if (existing.key === UserRole.SUPER_ADMIN && actor.role !== UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Cannot edit System Super Admin role');
      }
    }

    const data: {
      name?: string;
      description?: string;
      permissions?: string[];
      isActive?: boolean;
    } = {};
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) throw new BadRequestException('Role name is required');
      const clash = await this.prisma.role.findFirst({
        where: { tenantId: actor.tenantId, name, NOT: { id } },
      });
      if (clash) throw new ConflictException('A role with this name already exists');
      data.name = name;
    }
    if (dto.description !== undefined) data.description = dto.description.trim();
    if (dto.permissions !== undefined) {
      data.permissions = this.sanitizePermissions(actor, dto.permissions);
    }
    if (dto.isActive !== undefined && !existing.isSystem) {
      data.isActive = dto.isActive;
    }

    const row = await this.prisma.role.update({
      where: { id },
      data,
      include: { _count: { select: { users: true } } },
    });
    return mapRole(row);
  }

  async duplicate(actor: RequestUser, id: string) {
    this.assertCanManage(actor);
    const existing = await this.prisma.role.findFirst({
      where: { id, tenantId: actor.tenantId },
    });
    if (!existing) throw new NotFoundException('Role not found');
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      existing.key === UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException('Cannot duplicate this role');
    }

    let name = `${existing.name} (copy)`;
    let n = 2;
    while (
      await this.prisma.role.findFirst({
        where: { tenantId: actor.tenantId, name },
      })
    ) {
      name = `${existing.name} (copy ${n})`;
      n += 1;
    }

    const permissions = this.sanitizePermissions(actor, existing.permissions);
    const row = await this.prisma.role.create({
      data: {
        tenantId: actor.tenantId,
        name,
        description: existing.description,
        key: '',
        permissions,
        isSystem: false,
        isActive: true,
      },
      include: { _count: { select: { users: true } } },
    });
    return mapRole(row);
  }

  async remove(actor: RequestUser, id: string) {
    this.assertCanManage(actor);
    const existing = await this.prisma.role.findFirst({
      where: { id, tenantId: actor.tenantId },
      include: { _count: { select: { users: true } } },
    });
    if (!existing) throw new NotFoundException('Role not found');
    if (existing.isSystem) {
      throw new ForbiddenException('System roles cannot be deleted');
    }
    if (existing._count.users > 0) {
      throw new BadRequestException(
        `Role is assigned to ${existing._count.users} user(s). Reassign them first.`,
      );
    }
    await this.prisma.role.delete({ where: { id } });
    return { deleted: true };
  }

  async findRoleForUser(tenantId: string, roleId: string | null | undefined) {
    if (!roleId) return null;
    return this.prisma.role.findFirst({
      where: { id: roleId, tenantId, isActive: true },
    });
  }
}
