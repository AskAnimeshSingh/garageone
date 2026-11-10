import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CustomerOtpPurpose } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomInt } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { normalizeMobile } from '../common/mobile.util';

@Injectable()
export class CustomerOtpService {
  private readonly logger = new Logger(CustomerOtpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private ttlSeconds() {
    return Number(this.config.get('CUSTOMER_OTP_TTL_SECONDS') ?? 300);
  }

  private maxAttempts() {
    return Number(this.config.get('CUSTOMER_OTP_MAX_ATTEMPTS') ?? 5);
  }

  async request(
    tenantId: string,
    mobileRaw: string,
    purpose: CustomerOtpPurpose,
  ) {
    const mobile = normalizeMobile(mobileRaw);
    if (mobile.length < 8) {
      throw new BadRequestException('Invalid mobile number');
    }

    const recent = await this.prisma.customerOtpChallenge.findFirst({
      where: {
        tenantId,
        mobile,
        purpose,
        createdAt: { gte: new Date(Date.now() - 60_000) },
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });
    if (recent) {
      throw new HttpException(
        'Please wait before requesting another code',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = String(randomInt(100000, 999999));
    const codeHash = await bcrypt.hash(code, 8);
    const expiresAt = new Date(Date.now() + this.ttlSeconds() * 1000);

    await this.prisma.customerOtpChallenge.create({
      data: { tenantId, mobile, codeHash, purpose, expiresAt },
    });

    // Dev / staging: log OTP. Production: wire SMS/WhatsApp provider.
    const provider = this.config.get('CUSTOMER_OTP_PROVIDER', 'console');
    if (provider === 'console') {
      this.logger.warn(
        `[OTP:${purpose}] mobile=${mobile} code=${code} (console provider)`,
      );
    }

    return {
      sent: true,
      mobile,
      purpose: purpose.toLowerCase(),
      expiresInSeconds: this.ttlSeconds(),
      // Only expose in non-production for easier testing
      ...(this.config.get('NODE_ENV') !== 'production' ||
      provider === 'console'
        ? { devCode: code }
        : {}),
    };
  }

  async verify(
    tenantId: string,
    mobileRaw: string,
    purpose: CustomerOtpPurpose,
    code: string,
  ) {
    const mobile = normalizeMobile(mobileRaw);
    const challenge = await this.prisma.customerOtpChallenge.findFirst({
      where: {
        tenantId,
        mobile,
        purpose,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!challenge) {
      throw new BadRequestException('No active verification code');
    }
    if (challenge.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Verification code expired');
    }
    if (challenge.attempts >= this.maxAttempts()) {
      throw new HttpException(
        'Too many invalid attempts',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const ok = await bcrypt.compare(String(code).trim(), challenge.codeHash);
    if (!ok) {
      await this.prisma.customerOtpChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('Invalid verification code');
    }

    await this.prisma.customerOtpChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: new Date() },
    });

    return { mobile };
  }

  hashToken(raw: string) {
    return createHash('sha256').update(raw).digest('hex');
  }
}
