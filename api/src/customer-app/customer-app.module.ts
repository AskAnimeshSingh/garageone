import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { CustomerAuthController } from './auth/customer-auth.controller';
import { CustomerAuthService } from './auth/customer-auth.service';
import { CustomerJwtStrategy } from './auth/customer-jwt.strategy';
import { CustomerOtpService } from './auth/customer-otp.service';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'customer-jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => {
        const secret = config.get<string>(
          'CUSTOMER_JWT_SECRET',
          config.get<string>('JWT_SECRET', 'change-me') + '-customer',
        );
        const expiresIn = config.get<string>('CUSTOMER_JWT_EXPIRES_IN', '1h');
        return {
          secret,
          signOptions: { expiresIn: expiresIn as `${number}h` },
        };
      },
    }),
  ],
  controllers: [CustomerAuthController],
  providers: [CustomerAuthService, CustomerOtpService, CustomerJwtStrategy],
  exports: [CustomerAuthService],
})
export class CustomerAppModule {}
