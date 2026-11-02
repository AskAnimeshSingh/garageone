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
import { permissionsForRole } from '../common/rbac/permissions';
import { isProtectedUserEmail } from '../common/rbac/protected-users';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from '../auth/dto/create-user.dto';
import { UpdateUserDto } from '../auth/dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: RequestUser) {
    const where =
      actor.role === UserRole.SUPER_ADMIN
        ? {}
        : { tenantId: actor.tenantId, branchId: actor.branchId };
    const rows = await this.prisma.user.findMany({
      where,
      include: { branch: true, tenant: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((u) => ({
      ...mapAuthUser(u),
      isActive: u.isActive,
      permissions: permissionsForRole(u.role),
      isProtected: isProtectedUserEmail(u.email),
      createdAt: u.createdAt.toISOString(),
    }));
  }

  async create(actor: RequestUser, dto: CreateUserDto) {
    this.assertCanAssignRole(actor, dto.role);
    const email = dto.email.toLowerCase().trim();
    if (isProtectedUserEmail(email)) {
      throw new ForbiddenException('This system account cannot be created manually');
    }
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const row = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        name: dto.name.trim(),
        role: dto.role,
        tenantId: actor.tenantId,
        branchId: actor.branchId,
        isActive: dto.isActive ?? true,
      },
      include: { branch: true, tenant: true },
    });
    return {
      ...mapAuthUser(row),
      isActive: row.isActive,
      permissions: permissionsForRole(row.role),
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

    if (dto.role) this.assertCanAssignRole(actor, dto.role);

    // Controllers/staff cannot change owner/super_admin accounts
    if (
      (target.role === UserRole.SUPER_ADMIN ||
        target.role === UserRole.GARAGE_OWNER) &&
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.GARAGE_OWNER
    ) {
      throw new ForbiddenException('Cannot modify this account');
    }

    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : undefined;

    const row = await this.prisma.user.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        role: dto.role,
        isActive: dto.isActive,
        ...(passwordHash ? { passwordHash } : {}),
      },
      include: { branch: true, tenant: true },
    });
    return {
      ...mapAuthUser(row),
      isActive: row.isActive,
      permissions: permissionsForRole(row.role),
      isProtected: isProtectedUserEmail(row.email),
    };
  }

  async remove(actor: RequestUser, id: string) {
    const target = await this.prisma.user.findFirst({
      where:
        actor.role === UserRole.SUPER_ADMIN
          ? { id }
          : { id, tenantId: actor.tenantId, branchId: actor.branchId },
    });
    if (!target) throw new NotFoundException('User not found');
    if (isProtectedUserEmail(target.email)) {
      throw new ForbiddenException('Protected system account cannot be deleted');
    }
    if (target.id === actor.id) {
      throw new ForbiddenException('Cannot delete your own account');
    }
    await this.prisma.user.delete({ where: { id } });
    return { deleted: true };
  }

  private assertCanAssignRole(actor: RequestUser, role: UserRole) {
    if (actor.role === UserRole.SUPER_ADMIN) return;
    if (actor.role === UserRole.GARAGE_OWNER) {
      if (role === UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Cannot assign Super Admin role');
      }
      return;
    }
    throw new ForbiddenException('Only Owner / Super Admin can assign roles');
  }
}
