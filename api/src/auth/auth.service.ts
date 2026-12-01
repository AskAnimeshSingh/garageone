import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { generateSecret, generateURI, verify } from 'otplib';
import * as QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import { assertWorkshopAccess } from '../common/tenant-access';
import { mapAuthUser } from './auth.mapper';
import type { AuthUserResponse, JwtPayload } from './auth.types';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: LoginDto): Promise<{ accessToken: string; user: AuthUserResponse }> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
      include: {
        branch: true,
        tenant: true,
        roleDefinition: true,
        roleAssignments: { include: { role: true } },
      },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid email or password');

    // Workshop Panel access gate: subscription + workshop active.
    assertWorkshopAccess(user.tenant, user.branch);

    if (user.twoFactorEnabled) {
      if (!dto.totp) throw new UnauthorizedException('2FA code required');
      if (!user.twoFactorSecret) {
        throw new BadRequestException('2FA misconfigured');
      }
      const check = await verify({
        token: dto.totp,
        secret: user.twoFactorSecret,
      });
      if (!check.valid) throw new UnauthorizedException('Invalid 2FA code');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      branchId: user.branchId,
      tenantId: user.tenantId,
    };
    const accessToken = await this.jwt.signAsync(payload);
    const [workshops, planFeatures] = await Promise.all([
      this.listWorkshops(user),
      this.planFeatures(user.tenant.planCode),
    ]);
    return { accessToken, user: mapAuthUser(user, workshops, planFeatures) };
  }

  async setup2fa(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    const secret = generateSecret();
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorSecret: secret, twoFactorEnabled: false },
    });
    const issuer = this.config.get<string>('TWO_FA_ISSUER', 'GarageOne');
    const otpauth = generateURI({
      issuer,
      label: user.email,
      secret,
    });
    const qrCodeDataUrl = await QRCode.toDataURL(otpauth);
    return { secret, otpauth, qrCodeDataUrl };
  }

  async enable2fa(userId: string, totp: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.twoFactorSecret) {
      throw new BadRequestException('Run 2FA setup first');
    }
    const check = await verify({ token: totp, secret: user.twoFactorSecret });
    if (!check.valid) throw new BadRequestException('Invalid 2FA code');
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true },
    });
    return { enabled: true };
  }

  async verify2fa(userId: string, totp: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.twoFactorSecret || !user.twoFactorEnabled) {
      throw new BadRequestException('2FA not enabled');
    }
    const check = await verify({ token: totp, secret: user.twoFactorSecret });
    if (!check.valid) throw new BadRequestException('Invalid 2FA code');
    return { valid: true };
  }

  async me(userId: string): Promise<AuthUserResponse> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        branch: true,
        tenant: true,
        roleDefinition: true,
        roleAssignments: { include: { role: true } },
      },
    });
    assertWorkshopAccess(user.tenant, user.branch);
    const [workshops, planFeatures] = await Promise.all([
      this.listWorkshops(user),
      this.planFeatures(user.tenant.planCode),
    ]);
    return mapAuthUser(user, workshops, planFeatures);
  }

  private async planFeatures(planCode: string) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: planCode },
      select: { features: true },
    });
    return plan?.features ?? [];
  }

  private listWorkshops(user: {
    role: string;
    tenantId: string;
    branch: { id: string; name: string };
  }) {
    if (user.role === 'PLATFORM_ADMIN') return Promise.resolve([]);
    return this.prisma.branch.findMany({
      where: { tenantId: user.tenantId },
      select: { id: true, name: true, code: true, city: true },
      orderBy: { name: 'asc' },
    });
  }
}
