import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { CustomerAccountStatus } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  CustomerAccessPayload,
  RequestCustomerUser,
} from '../common/customer-auth.types';

@Injectable()
export class CustomerJwtStrategy extends PassportStrategy(
  Strategy,
  'customer-jwt',
) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>(
        'CUSTOMER_JWT_SECRET',
        config.get<string>('JWT_SECRET', 'change-me') + '-customer',
      ),
    });
  }

  async validate(payload: CustomerAccessPayload): Promise<RequestCustomerUser> {
    if (payload?.typ !== 'customer_access' || !payload.sub) {
      throw new UnauthorizedException('Invalid customer token');
    }
    const account = await this.prisma.customerAccount.findFirst({
      where: {
        id: payload.sub,
        status: CustomerAccountStatus.ACTIVE,
      },
    });
    if (!account) throw new UnauthorizedException('Account not found or blocked');
    return {
      accountId: account.id,
      tenantId: account.tenantId,
      branchId: account.branchId,
      customerId: account.customerId,
      mobile: account.mobile,
      email: account.email,
      preferredLanguage: account.preferredLanguage,
    };
  }
}
