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
  } as const;

  async list(actor: RequestUser) {
    await this.roles.ensureSystemRoles(actor.tenantId);
    const where =
      actor.role === UserRole.SUPER_ADMIN
        ? { tenantId: actor.tenantId }
        : {
            tenantId: actor.tenantId,
            branchId: actor.branchId,
            // Branch admins / staff must never see System Super Admin accounts
            role: { not: UserRole.SUPER_ADMIN },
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
    }));
  }

  async create(actor: RequestUser, dto: CreateUserDto) {
    const email = dto.email.toLowerCase().trim();
    if (isProtectedUserEmail(email)) {
      throw new ForbiddenException('This system account cannot be created manually');
    }
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new ConflictException('Email already registered');

    const { role, roleId } = await this.resolveRoleAssignment(actor, dto.role, dto.roleId);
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
    return {
      ...mapAuthUser(row),
      isActive: row.isActive,
      isProtected: false,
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

    // Branch admin cannot edit Super Admin or change another Branch Admin's role
    if (actor.role === UserRole.GARAGE_OWNER) {
      if (target.role === UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Cannot modify System Super Admin');
      }
      if (target.role === UserRole.GARAGE_OWNER && target.id !== actor.id) {
        throw new ForbiddenException('Cannot modify another Branch Admin');
      }
    }

    let nextBranchId: string | undefined;
    if (dto.branchId) {
      if (actor.role !== UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Only System Super Admin can move users between branches');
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
    if (dto.role !== undefined || dto.roleId !== undefined) {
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
    return {
      ...mapAuthUser(row),
      isActive: row.isActive,
      isProtected: isProtectedUserEmail(row.email),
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
    // Branch admin may delete branch staff only (not other branch admins / owners)
    if (actor.role === UserRole.GARAGE_OWNER) {
      if (target.role === UserRole.GARAGE_OWNER) {
        throw new ForbiddenException('Cannot delete another Branch Admin');
      }
    } else if (actor.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Only Branch Admin or Super Admin can delete users');
    }
    await this.prisma.user.delete({ where: { id } });
    return { deleted: true };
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

      // Custom role
      if (actor.role === UserRole.SUPER_ADMIN) {
        throw new ForbiddenException(
          'System Super Admin can only assign Branch Admin roles',
        );
      }
      if (actor.role !== UserRole.GARAGE_OWNER) {
        throw new ForbiddenException('Only Branch Admin can assign custom roles');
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
    if (role === UserRole.CUSTOM) {
      if (actor.role !== UserRole.GARAGE_OWNER) {
        throw new ForbiddenException('Only Branch Admin can assign custom roles');
      }
      return;
    }
    if (actor.role === UserRole.SUPER_ADMIN) {
      if (role !== UserRole.GARAGE_OWNER) {
        throw new ForbiddenException(
          'System Super Admin can only create Branch Admins (Workshop Admin)',
        );
      }
      return;
    }
    if (actor.role === UserRole.GARAGE_OWNER) {
      if (role === UserRole.SUPER_ADMIN || role === UserRole.GARAGE_OWNER) {
        throw new ForbiddenException('Cannot assign this role');
      }
      return;
    }
    throw new ForbiddenException('Only Owner / Super Admin can assign roles');
  }

  private async resolveBranchId(actor: RequestUser, requested?: string) {
    if (actor.role === UserRole.SUPER_ADMIN) {
      if (!requested?.trim()) {
        throw new ForbiddenException('Select a branch for the Branch Admin');
      }
      const branch = await this.prisma.branch.findFirst({
        where: { id: requested.trim(), tenantId: actor.tenantId },
      });
      if (!branch) throw new ForbiddenException('Branch not found in your organization');
      return branch.id;
    }
    return actor.branchId;
  }
}
