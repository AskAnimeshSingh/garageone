import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { resolvePermissionsUnion } from '../common/rbac/permissions';
import { assertWorkshopAccess } from '../common/tenant-access';
import { PrismaService } from '../prisma/prisma.service';
import type { JwtPayload, RequestUser } from './auth.types';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET', 'change-me'),
    });
  }

  async validate(payload: JwtPayload): Promise<RequestUser> {
    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, isActive: true },
      include: {
        branch: true,
        tenant: true,
        roleDefinition: true,
        roleAssignments: { include: { role: true } },
      },
    });
    if (!user) throw new UnauthorizedException();
    assertWorkshopAccess(user.tenant, user.branch);
    const extra = user.roleAssignments.map((a) => ({
      key: a.role.key,
      permissions: a.role.permissions,
    }));
    const plan = user.tenant.isPlatform
      ? null
      : await this.prisma.subscriptionPlan.findUnique({
          where: { code: user.tenant.planCode },
          select: { features: true, isActive: true },
        });
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      roleId: user.roleId,
      branchId: user.branchId,
      tenantId: user.tenantId,
      permissions: resolvePermissionsUnion(
        user.role,
        user.roleDefinition?.permissions,
        extra,
      ),
      planFeatures:
        plan && plan.isActive ? plan.features : user.tenant.isPlatform ? ['all'] : [],
    };
  }
}
