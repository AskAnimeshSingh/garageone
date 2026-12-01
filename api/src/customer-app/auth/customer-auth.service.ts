import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  CustomerAccountStatus,
  CustomerOtpPurpose,
  CustomerStatus,
  CustomerType,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  CustomerAccessPayload,
  CustomerRefreshPayload,
  CustomerRegisterPayload,
  CustomerResetPayload,
  RequestCustomerUser,
} from '../common/customer-auth.types';
import { mobilesMatch, normalizeMobile } from '../common/mobile.util';
import { mapCustomerAuthUser } from './customer-auth.mapper';
import { CustomerOtpService } from './customer-otp.service';
import type {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshDto,
  RegisterDto,
  RequestOtpDto,
  ResetPasswordDto,
  ResolveTenantDto,
  UpdateProfileDto,
  VerifyOtpDto,
} from './dto/customer-auth.dto';

@Injectable()
export class CustomerAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly otp: CustomerOtpService,
  ) {}

  private customerSecret() {
    return this.config.get<string>(
      'CUSTOMER_JWT_SECRET',
      this.config.get<string>('JWT_SECRET', 'change-me') + '-customer',
    );
  }

  private accessTtl() {
    return this.config.get<string>('CUSTOMER_JWT_EXPIRES_IN', '1h');
  }

  private refreshTtl() {
    return this.config.get<string>('CUSTOMER_REFRESH_EXPIRES_IN', '30d');
  }

  private purposeMap(
    p: 'login' | 'register' | 'reset_password',
  ): CustomerOtpPurpose {
    if (p === 'login') return CustomerOtpPurpose.LOGIN;
    if (p === 'register') return CustomerOtpPurpose.REGISTER;
    return CustomerOtpPurpose.RESET_PASSWORD;
  }

  async resolveScope(dto: ResolveTenantDto) {
    if (dto.branchCode?.trim()) {
      const branch = await this.prisma.branch.findFirst({
        where: {
          code: dto.branchCode.trim(),
          isActive: true,
          tenant: { isPlatform: false },
        },
        include: { tenant: true },
      });
      if (!branch) throw new NotFoundException('Workshop code not found');
      return {
        tenantId: branch.tenantId,
        branchId: branch.id,
        branchCode: branch.code,
        tenantName: branch.tenant.name,
        branchName: branch.name,
      };
    }
    if (dto.branchId?.trim()) {
      const branch = await this.prisma.branch.findFirst({
        where: {
          id: dto.branchId.trim(),
          isActive: true,
          tenant: { isPlatform: false },
        },
        include: { tenant: true },
      });
      if (!branch) throw new NotFoundException('Workshop not found');
      return {
        tenantId: branch.tenantId,
        branchId: branch.id,
        branchCode: branch.code,
        tenantName: branch.tenant.name,
        branchName: branch.name,
      };
    }
    if (dto.tenantId?.trim()) {
      const tenant = await this.prisma.tenant.findFirst({
        where: { id: dto.tenantId.trim(), isPlatform: false },
        include: { branches: { where: { isActive: true }, take: 1 } },
      });
      if (!tenant?.branches[0]) {
        throw new NotFoundException('Tenant or active workshop not found');
      }
      const branch = tenant.branches[0];
      return {
        tenantId: tenant.id,
        branchId: branch.id,
        branchCode: branch.code,
        tenantName: tenant.name,
        branchName: branch.name,
      };
    }
    // Dev convenience: first active branch
    const branch = await this.prisma.branch.findFirst({
      where: { isActive: true, tenant: { isPlatform: false } },
      include: { tenant: true },
      orderBy: { name: 'asc' },
    });
    if (!branch) throw new NotFoundException('No active workshop configured');
    return {
      tenantId: branch.tenantId,
      branchId: branch.id,
      branchCode: branch.code,
      tenantName: branch.tenant.name,
      branchName: branch.name,
    };
  }

  async requestOtp(dto: RequestOtpDto) {
    const scope = await this.resolveScope(dto);
    const mobile = normalizeMobile(dto.mobile);
    const purpose = this.purposeMap(dto.purpose);

    if (purpose === CustomerOtpPurpose.REGISTER) {
      const exists = await this.prisma.customerAccount.findFirst({
        where: { tenantId: scope.tenantId, mobile },
      });
      if (exists) {
        throw new ConflictException(
          'Account already exists — use login instead',
        );
      }
    }

    if (
      purpose === CustomerOtpPurpose.LOGIN ||
      purpose === CustomerOtpPurpose.RESET_PASSWORD
    ) {
      const account = await this.prisma.customerAccount.findFirst({
        where: { tenantId: scope.tenantId, mobile },
      });
      if (!account) {
        throw new NotFoundException('No customer account for this mobile');
      }
      if (account.status === CustomerAccountStatus.BLOCKED) {
        throw new ForbiddenException('Account is blocked');
      }
    }

    const result = await this.otp.request(scope.tenantId, mobile, purpose);
    return { ...result, ...scope };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const scope = await this.resolveScope(dto);
    const purpose = this.purposeMap(dto.purpose);
    const { mobile } = await this.otp.verify(
      scope.tenantId,
      dto.mobile,
      purpose,
      dto.code,
    );

    if (purpose === CustomerOtpPurpose.REGISTER) {
      const registrationToken = await this.jwt.signAsync(
        {
          typ: 'customer_register',
          tenantId: scope.tenantId,
          branchId: scope.branchId,
          mobile,
        } satisfies CustomerRegisterPayload,
        { secret: this.customerSecret(), expiresIn: '15m' },
      );
      return {
        next: 'register',
        registrationToken,
        mobile,
        ...scope,
      };
    }

    if (purpose === CustomerOtpPurpose.RESET_PASSWORD) {
      const account = await this.prisma.customerAccount.findFirst({
        where: { tenantId: scope.tenantId, mobile },
      });
      if (!account) throw new NotFoundException('Account not found');
      const resetToken = await this.jwt.signAsync(
        {
          typ: 'customer_reset',
          accountId: account.id,
          mobile,
        } satisfies CustomerResetPayload,
        { secret: this.customerSecret(), expiresIn: '15m' },
      );
      return { next: 'reset_password', resetToken, mobile, ...scope };
    }

    // LOGIN via OTP
    const account = await this.prisma.customerAccount.findFirst({
      where: { tenantId: scope.tenantId, mobile },
      include: { customer: true },
    });
    if (!account) throw new NotFoundException('Account not found');
    return this.issueSession(account, account.customer, dto);
  }

  async register(dto: RegisterDto) {
    let payload: CustomerRegisterPayload;
    try {
      payload = await this.jwt.verifyAsync<CustomerRegisterPayload>(
        dto.registrationToken,
        { secret: this.customerSecret() },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired registration token');
    }
    if (payload.typ !== 'customer_register') {
      throw new UnauthorizedException('Invalid registration token');
    }

    const mobile = normalizeMobile(payload.mobile);
    const existing = await this.prisma.customerAccount.findFirst({
      where: { tenantId: payload.tenantId, mobile },
    });
    if (existing) throw new ConflictException('Account already registered');

    let customer = await this.prisma.customer.findFirst({
      where: { branchId: payload.branchId, mobile },
    });

    const passwordHash = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : null;

    if (!customer) {
      // Also try loose match on digits
      const candidates = await this.prisma.customer.findMany({
        where: { branchId: payload.branchId },
        take: 500,
      });
      customer =
        candidates.find((c) => mobilesMatch(c.mobile, mobile)) ?? null;
    }

    if (!customer) {
      const count = await this.prisma.customer.count({
        where: { branchId: payload.branchId },
      });
      customer = await this.prisma.customer.create({
        data: {
          branchId: payload.branchId,
          customerNumber: `CUS-${1000 + count + 1}`,
          firstName: dto.firstName.trim(),
          secondName: dto.secondName.trim(),
          mobile,
          whatsapp: normalizeMobile(dto.whatsapp || mobile) || mobile,
          whatsappSameAsMobile: !dto.whatsapp,
          email: dto.email?.trim().toLowerCase() || '',
          type: CustomerType.INDIVIDUAL,
          status: CustomerStatus.ACTIVE,
          preferredLanguage: dto.preferredLanguage || 'en',
          source: 'customer_app',
        },
      });
    } else {
      customer = await this.prisma.customer.update({
        where: { id: customer.id },
        data: {
          firstName: dto.firstName.trim() || customer.firstName,
          secondName: dto.secondName.trim() || customer.secondName,
          email: dto.email?.trim().toLowerCase() || customer.email,
          preferredLanguage:
            dto.preferredLanguage || customer.preferredLanguage,
        },
      });
    }

    const account = await this.prisma.customerAccount.create({
      data: {
        tenantId: payload.tenantId,
        branchId: payload.branchId,
        customerId: customer.id,
        mobile,
        email: dto.email?.trim().toLowerCase() || customer.email || '',
        passwordHash,
        status: CustomerAccountStatus.ACTIVE,
        preferredLanguage: dto.preferredLanguage || 'en',
      },
      include: { customer: true },
    });

    return this.issueSession(account, account.customer, dto);
  }

  async login(dto: LoginDto) {
    const scope = await this.resolveScope(dto);
    const identifier = dto.identifier.trim();
    const mobileGuess = normalizeMobile(identifier);

    const account = await this.prisma.customerAccount.findFirst({
      where: {
        tenantId: scope.tenantId,
        OR: [
          ...(mobileGuess.length >= 8 ? [{ mobile: mobileGuess }] : []),
          { email: identifier.toLowerCase() },
          { mobile: identifier },
        ],
      },
      include: { customer: true },
    });

    // Loose mobile match fallback
    let resolved = account;
    if (!resolved && mobileGuess.length >= 8) {
      const all = await this.prisma.customerAccount.findMany({
        where: { tenantId: scope.tenantId },
        include: { customer: true },
        take: 1000,
      });
      resolved =
        all.find((a) => mobilesMatch(a.mobile, mobileGuess)) ?? null;
    }

    if (!resolved?.passwordHash) {
      throw new UnauthorizedException('Invalid mobile/email or password');
    }
    if (resolved.status === CustomerAccountStatus.BLOCKED) {
      throw new ForbiddenException('Account is blocked');
    }
    const ok = await bcrypt.compare(dto.password, resolved.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid mobile/email or password');
    }
    return this.issueSession(resolved, resolved.customer, dto);
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    return this.requestOtp({
      ...dto,
      purpose: 'reset_password',
    });
  }

  async resetPassword(dto: ResetPasswordDto) {
    let payload: CustomerResetPayload;
    try {
      payload = await this.jwt.verifyAsync<CustomerResetPayload>(
        dto.resetToken,
        { secret: this.customerSecret() },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired reset token');
    }
    if (payload.typ !== 'customer_reset') {
      throw new UnauthorizedException('Invalid reset token');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    const account = await this.prisma.customerAccount.update({
      where: { id: payload.accountId },
      data: { passwordHash },
      include: { customer: true },
    });

    // Revoke refresh tokens after password change
    await this.prisma.customerRefreshToken.updateMany({
      where: { accountId: account.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return {
      reset: true,
      mobile: account.mobile,
      message: 'Password updated — you can log in now',
    };
  }

  async refresh(dto: RefreshDto) {
    let payload: CustomerRefreshPayload;
    try {
      payload = await this.jwt.verifyAsync<CustomerRefreshPayload>(
        dto.refreshToken,
        { secret: this.customerSecret() },
      );
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (payload.typ !== 'customer_refresh') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = this.otp.hashToken(dto.refreshToken);
    const stored = await this.prisma.customerRefreshToken.findFirst({
      where: {
        id: payload.tid,
        accountId: payload.sub,
        tokenHash,
        revokedAt: null,
      },
      include: {
        account: { include: { customer: true } },
      },
    });
    if (!stored || stored.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Refresh token expired or revoked');
    }
    if (stored.account.status !== CustomerAccountStatus.ACTIVE) {
      throw new ForbiddenException('Account is not active');
    }

    await this.prisma.customerRefreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.issueSession(stored.account, stored.account.customer, {});
  }

  async logout(user: RequestCustomerUser, refreshToken?: string) {
    if (refreshToken) {
      const tokenHash = this.otp.hashToken(refreshToken);
      await this.prisma.customerRefreshToken.updateMany({
        where: { accountId: user.accountId, tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    } else {
      await this.prisma.customerRefreshToken.updateMany({
        where: { accountId: user.accountId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { loggedOut: true };
  }

  async me(user: RequestCustomerUser) {
    const account = await this.prisma.customerAccount.findUniqueOrThrow({
      where: { id: user.accountId },
      include: { customer: true },
    });
    return mapCustomerAuthUser(account, account.customer);
  }

  async updateProfile(user: RequestCustomerUser, dto: UpdateProfileDto) {
    const account = await this.prisma.customerAccount.update({
      where: { id: user.accountId },
      data: {
        email: dto.email?.trim().toLowerCase(),
        preferredLanguage: dto.preferredLanguage,
      },
      include: { customer: true },
    });
    const customer = await this.prisma.customer.update({
      where: { id: user.customerId },
      data: {
        firstName: dto.firstName?.trim(),
        secondName: dto.secondName?.trim(),
        email: dto.email?.trim().toLowerCase(),
        preferredLanguage: dto.preferredLanguage,
      },
    });
    return mapCustomerAuthUser(account, customer);
  }

  async changePassword(user: RequestCustomerUser, dto: ChangePasswordDto) {
    const account = await this.prisma.customerAccount.findUniqueOrThrow({
      where: { id: user.accountId },
    });
    if (account.passwordHash) {
      if (!dto.currentPassword) {
        throw new BadRequestException('Current password is required');
      }
      const ok = await bcrypt.compare(
        dto.currentPassword,
        account.passwordHash,
      );
      if (!ok) throw new UnauthorizedException('Current password is wrong');
    }
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.customerAccount.update({
      where: { id: account.id },
      data: { passwordHash },
    });
    await this.prisma.customerRefreshToken.updateMany({
      where: { accountId: account.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { changed: true };
  }

  private async issueSession(
    account: {
      id: string;
      tenantId: string;
      branchId: string;
      customerId: string;
      mobile: string;
      email: string;
      preferredLanguage: string;
      status: CustomerAccountStatus;
    },
    _customer: unknown,
    device?: {
      platform?: string;
      deviceName?: string;
      appVersion?: string;
      pushToken?: string;
    },
  ) {
    if (account.status === CustomerAccountStatus.BLOCKED) {
      throw new ForbiddenException('Account is blocked');
    }

    await this.prisma.customerAccount.update({
      where: { id: account.id },
      data: { lastLoginAt: new Date(), status: CustomerAccountStatus.ACTIVE },
    });

    let deviceId: string | undefined;
    if (device?.platform || device?.pushToken || device?.deviceName) {
      const created = await this.prisma.customerDevice.create({
        data: {
          accountId: account.id,
          platform: device.platform || 'unknown',
          deviceName: device.deviceName || '',
          appVersion: device.appVersion || '',
          pushToken: device.pushToken || '',
        },
      });
      deviceId = created.id;
    }

    const accessPayload: CustomerAccessPayload = {
      sub: account.id,
      typ: 'customer_access',
      tenantId: account.tenantId,
      branchId: account.branchId,
      customerId: account.customerId,
      mobile: account.mobile,
    };

    const accessToken = await this.jwt.signAsync(accessPayload, {
      secret: this.customerSecret(),
      expiresIn: this.accessTtl() as never,
    });

    const refreshRowId = randomBytes(12).toString('hex');
    const refreshPayload: CustomerRefreshPayload = {
      sub: account.id,
      typ: 'customer_refresh',
      tid: refreshRowId,
    };
    const refreshToken = await this.jwt.signAsync(refreshPayload, {
      secret: this.customerSecret(),
      expiresIn: this.refreshTtl() as never,
    });

    const expiresAt = new Date(
      Date.now() + this.parseDurationMs(this.refreshTtl()),
    );
    await this.prisma.customerRefreshToken.create({
      data: {
        id: refreshRowId,
        accountId: account.id,
        tokenHash: this.otp.hashToken(refreshToken),
        deviceId,
        expiresAt,
      },
    });

    const fresh = await this.prisma.customerAccount.findUniqueOrThrow({
      where: { id: account.id },
      include: { customer: true },
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.accessTtl(),
      user: mapCustomerAuthUser(fresh, fresh.customer),
    };
  }

  private parseDurationMs(raw: string): number {
    const m = /^(\d+)([smhd])$/i.exec(raw.trim());
    if (!m) return 30 * 24 * 60 * 60 * 1000;
    const n = Number(m[1]);
    const u = m[2].toLowerCase();
    if (u === 's') return n * 1000;
    if (u === 'm') return n * 60 * 1000;
    if (u === 'h') return n * 60 * 60 * 1000;
    return n * 24 * 60 * 60 * 1000;
  }
}
