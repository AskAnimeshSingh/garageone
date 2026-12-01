import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import type { RequestUser } from '../auth/auth.types';
import { mapAuthUser } from '../auth/auth.mapper';
import { isProtectedUserEmail } from '../common/rbac/protected-users';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from '../auth/dto/create-user.dto';
import { UpdateUserDto } from '../auth/dto/update-user.dto';
import { RolesService } from '../roles/roles.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roles: RolesService,
  ) {}

  private userInclude = {
    branch: true,
    tenant: true,
    roleDefinition: true,
    roleAssignments: { include: { role: true } },
  } as const;

  async list(actor: RequestUser) {
    await this.roles.ensureSystemRoles(actor.tenantId);
    const where =
      actor.role === UserRole.SUPER_ADMIN
        ? { tenantId: actor.tenantId }
        : {
            tenantId: actor.tenantId,
            branchId: actor.branchId,
            // Workshop staff never see the Owner or platform seller accounts.
            role: {
              notIn: [UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN],
            },
          };
    const rows = await this.prisma.user.findMany({
      where,
      include: this.userInclude,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((u) => ({
      ...mapAuthUser(u),
      isActive: u.isActive,
      isProtected: isProtectedUserEmail(u.email),
      createdAt: u.createdAt.toISOString(),
      roleNames: (u.roleAssignments ?? []).map((a) => a.role.name),
    }));
  }

  async create(actor: RequestUser, dto: CreateUserDto) {
    const email = dto.email.toLowerCase().trim();
    if (isProtectedUserEmail(email)) {
      throw new ForbiddenException('This system account cannot be created manually');
    }
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new ConflictException('Email already registered');

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: actor.tenantId },
      select: { maxUsers: true, isPlatform: true },
    });
    if (tenant && !tenant.isPlatform) {
      const seats = await this.prisma.user.count({
        where: { tenantId: actor.tenantId, isActive: true },
      });
      if (seats >= tenant.maxUsers) {
        throw new ForbiddenException(
          `User limit reached for this plan (${tenant.maxUsers}). Contact GarageOne to upgrade.`,
        );
      }
    }

    const roleIdsInput = this.normalizeRoleIds(dto.roleIds, dto.roleId);
    const { role, roleId } = roleIdsInput.length
      ? await this.resolvePrimaryFromRoleIds(actor, roleIdsInput)
      : await this.resolveRoleAssignment(actor, dto.role, dto.roleId);
    const branchId = await this.resolveBranchId(actor, dto.branchId);
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const row = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        name: dto.name.trim(),
        role,
        roleId,
        tenantId: actor.tenantId,
        branchId,
        isActive: dto.isActive ?? true,
      },
      include: this.userInclude,
    });
    const syncIds = roleIdsInput.length ? roleIdsInput : roleId ? [roleId] : [];
    if (syncIds.length) {
      await this.syncUserRoleAssignments(row.id, syncIds);
    }
    const fresh = await this.prisma.user.findUniqueOrThrow({
      where: { id: row.id },
      include: this.userInclude,
    });
    return {
      ...mapAuthUser(fresh),
      isActive: fresh.isActive,
      isProtected: false,
      roleNames: (fresh.roleAssignments ?? []).map((a) => a.role.name),
    };
  }

  async update(actor: RequestUser, id: string, dto: UpdateUserDto) {
    const target = await this.prisma.user.findFirst({
      where:
        actor.role === UserRole.SUPER_ADMIN
          ? { id }
          : { id, tenantId: actor.tenantId, branchId: actor.branchId },
    });
    if (!target) throw new NotFoundException('User not found');

    if (isProtectedUserEmail(target.email)) {
      throw new ForbiddenException(
        'Protected system account cannot be modified, deactivated, or deleted',
      );
    }

    // Controllers/staff cannot change owner/super_admin accounts
    if (
      (target.role === UserRole.SUPER_ADMIN ||
        target.role === UserRole.GARAGE_OWNER) &&
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.GARAGE_OWNER
    ) {
      throw new ForbiddenException('Cannot modify this account');
    }

    // Workshop admin cannot edit Super Admin or change another Workshop Admin's role
    if (actor.role === UserRole.GARAGE_OWNER) {
      if (target.role === UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Cannot modify System Super Admin');
      }
      if (target.role === UserRole.GARAGE_OWNER && target.id !== actor.id) {
        throw new ForbiddenException('Cannot modify another Workshop Admin');
      }
    }

    let nextBranchId: string | undefined;
    if (dto.branchId) {
      if (actor.role !== UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Only System Super Admin can move users between workshops');
      }
      nextBranchId = await this.resolveBranchId(actor, dto.branchId);
    }

    let nextEmail: string | undefined;
    if (dto.email !== undefined) {
      nextEmail = dto.email.toLowerCase().trim();
      if (isProtectedUserEmail(nextEmail)) {
        throw new ForbiddenException('This email is reserved');
      }
      const taken = await this.prisma.user.findFirst({
        where: { email: nextEmail, NOT: { id } },
      });
      if (taken) throw new ConflictException('Email already registered');
    }

    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : undefined;

    let roleUpdate: { role?: UserRole; roleId?: string | null } = {};
    const roleIdsInput =
      dto.roleIds !== undefined
        ? this.normalizeRoleIds(dto.roleIds)
        : this.normalizeRoleIds(undefined, dto.roleId);
    if (dto.roleIds !== undefined) {
      const resolved = await this.resolvePrimaryFromRoleIds(actor, roleIdsInput);
      roleUpdate = { role: resolved.role, roleId: resolved.roleId };
    } else if (dto.role !== undefined || dto.roleId !== undefined) {
      const resolved = await this.resolveRoleAssignment(
        actor,
        dto.role ?? target.role,
        dto.roleId !== undefined ? dto.roleId : target.roleId,
      );
      roleUpdate = { role: resolved.role, roleId: resolved.roleId };
    }

    const row = await this.prisma.user.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        ...(nextEmail ? { email: nextEmail } : {}),
        ...roleUpdate,
        isActive: dto.isActive,
        ...(nextBranchId ? { branchId: nextBranchId } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
      include: this.userInclude,
    });
    if (dto.roleIds !== undefined) {
      await this.syncUserRoleAssignments(row.id, roleIdsInput);
    } else if (dto.roleId !== undefined && row.roleId) {
      await this.syncUserRoleAssignments(row.id, [row.roleId]);
    }
    const fresh = await this.prisma.user.findUniqueOrThrow({
      where: { id: row.id },
      include: this.userInclude,
    });
    return {
      ...mapAuthUser(fresh),
      isActive: fresh.isActive,
      isProtected: isProtectedUserEmail(fresh.email),
      roleNames: (fresh.roleAssignments ?? []).map((a) => a.role.name),
    };
  }

  async remove(actor: RequestUser, id: string) {
    const target = await this.prisma.user.findFirst({
      where:
        actor.role === UserRole.SUPER_ADMIN
          ? { id, tenantId: actor.tenantId }
          : { id, tenantId: actor.tenantId, branchId: actor.branchId },
    });
    if (!target) throw new NotFoundException('User not found');
    if (isProtectedUserEmail(target.email)) {
      throw new ForbiddenException('Protected system account cannot be deleted');
    }
    if (target.id === actor.id) {
      throw new ForbiddenException('Cannot delete your own account');
    }
    if (target.role === UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Cannot delete System Super Admin');
    }
    // Workshop admin may delete workshop staff only (not other workshop admins / owners)
    if (actor.role === UserRole.GARAGE_OWNER) {
      if (target.role === UserRole.GARAGE_OWNER) {
        throw new ForbiddenException('Cannot delete another Workshop Admin');
      }
    } else if (actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only Workshop Admin or Super Admin can delete users');
    }
    await this.prisma.user.delete({ where: { id } });
    return { deleted: true };
  }

  private normalizeRoleIds(roleIds?: string[], roleId?: string | null) {
    const ids = (roleIds ?? []).map((id) => id.trim()).filter(Boolean);
    if (ids.length) return [...new Set(ids)];
    if (roleId?.trim()) return [roleId.trim()];
    return [];
  }

  private async syncUserRoleAssignments(userId: string, roleIds: string[]) {
    const unique = [...new Set(roleIds)];
    await this.prisma.userRoleAssignment.deleteMany({
      where: { userId, roleId: { notIn: unique } },
    });
    for (const roleId of unique) {
      await this.prisma.userRoleAssignment.upsert({
        where: { userId_roleId: { userId, roleId } },
        create: { userId, roleId },
        update: {},
      });
    }
  }

  private async resolvePrimaryFromRoleIds(
    actor: RequestUser,
    roleIds: string[],
  ): Promise<{ role: UserRole; roleId: string }> {
    if (!roleIds.length) {
      throw new ForbiddenException('At least one role is required');
    }
    await this.roles.ensureSystemRoles(actor.tenantId);
    const rows = await this.prisma.role.findMany({
      where: {
        id: { in: roleIds },
        tenantId: actor.tenantId,
        isActive: true,
      },
    });
    if (rows.length !== roleIds.length) {
      throw new ForbiddenException('Role not found');
    }
    const byId = new Map(rows.map((r) => [r.id, r]));
    const ordered = roleIds.map((id) => byId.get(id)!);
    for (const row of ordered) {
      const enumRole =
        row.isSystem && row.key
          ? (row.key as UserRole)
          : UserRole.CUSTOM;
      this.assertCanAssignRole(actor, enumRole);
    }
    const primary = ordered[0];
    const primaryEnum =
      primary.isSystem && primary.key
        ? (primary.key as UserRole)
        : UserRole.CUSTOM;
    return { role: primaryEnum, roleId: primary.id };
  }

  /**
   * Prefer roleId when provided. System roles map to UserRole enum;
   * custom roles use CUSTOM + roleId.
   */
  private async resolveRoleAssignment(
    actor: RequestUser,
    roleHint: UserRole | undefined,
    roleId: string | null | undefined,
  ): Promise<{ role: UserRole; roleId: string }> {
    await this.roles.ensureSystemRoles(actor.tenantId);

    if (roleId) {
      const roleRow = await this.prisma.role.findFirst({
        where: { id: roleId, tenantId: actor.tenantId, isActive: true },
      });
      if (!roleRow) throw new ForbiddenException('Role not found');

      if (roleRow.isSystem && roleRow.key) {
        const systemRole = roleRow.key as UserRole;
        this.assertCanAssignRole(actor, systemRole);
        return { role: systemRole, roleId: roleRow.id };
      }

      // Custom role — Owner and Workshop in-charge can both assign.
      if (
        actor.role !== UserRole.SUPER_ADMIN &&
        actor.role !== UserRole.GARAGE_OWNER
      ) {
        throw new ForbiddenException('Only Owner or Workshop in-charge can assign custom roles');
      }
      return { role: UserRole.CUSTOM, roleId: roleRow.id };
    }

    if (!roleHint) {
      throw new ForbiddenException('Role is required');
    }
    this.assertCanAssignRole(actor, roleHint);

    const systemRow = await this.prisma.role.findFirst({
      where: { tenantId: actor.tenantId, key: roleHint },
    });
    if (!systemRow) {
      throw new ForbiddenException('System role definition missing — try again');
    }
    return { role: roleHint, roleId: systemRow.id };
  }

  private assertCanAssignRole(actor: RequestUser, role: UserRole) {
    if (role === UserRole.PLATFORM_ADMIN) {
      throw new ForbiddenException('Platform roles are managed in the Super Panel');
    }
    if (role === UserRole.CUSTOM) {
      if (
        actor.role !== UserRole.SUPER_ADMIN &&
        actor.role !== UserRole.GARAGE_OWNER
      ) {
        throw new ForbiddenException('Only Owner or Workshop in-charge can assign custom roles');
      }
      return;
    }
    if (actor.role === UserRole.SUPER_ADMIN) {
      // Owner runs the whole account: can create in-charges + all 11 staff roles.
      if (role === UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Cannot assign the Owner role');
      }
      return;
    }
    if (actor.role === UserRole.GARAGE_OWNER) {
      if (role === UserRole.SUPER_ADMIN || role === UserRole.GARAGE_OWNER) {
        throw new ForbiddenException('Cannot assign this role');
      }
      return;
    }
    throw new ForbiddenException('Only Owner or Workshop in-charge can assign roles');
  }

  private async resolveBranchId(actor: RequestUser, requested?: string) {
    if (actor.role === UserRole.SUPER_ADMIN) {
      if (!requested?.trim()) {
        throw new ForbiddenException('Select a workshop for the Workshop Admin');
      }
      const branch = await this.prisma.branch.findFirst({
        where: { id: requested.trim(), tenantId: actor.tenantId },
      });
      if (!branch) throw new ForbiddenException('Workshop not found in your organization');
      return branch.id;
    }
    return actor.branchId;
  }
}
