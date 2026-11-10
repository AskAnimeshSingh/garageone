import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { CustomerAuthService } from './customer-auth.service';
import { CustomerJwtAuthGuard } from './customer-jwt-auth.guard';
import { CurrentCustomer } from './decorators/current-customer.decorator';
import { CustomerRoute } from './decorators/public-customer.decorator';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshDto,
  RegisterDto,
  RequestOtpDto,
  ResetPasswordDto,
  UpdateProfileDto,
  VerifyOtpDto,
} from './dto/customer-auth.dto';
import type { RequestCustomerUser } from '../common/customer-auth.types';

@Controller('v1/customer/auth')
@CustomerRoute()
export class CustomerAuthController {
  constructor(private readonly auth: CustomerAuthService) {}

  /** Resolve default branch/tenant (optional helper for the app). */
  @Post('resolve-scope')
  resolveScope(
    @Body()
    body: { branchCode?: string; branchId?: string; tenantId?: string },
  ) {
    return this.auth.resolveScope(body);
  }

  @Post('otp/request')
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.auth.requestOtp(dto);
  }

  @Post('otp/verify')
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.auth.verifyOtp(dto);
  }

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto);
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto);
  }

  @Post('logout')
  @UseGuards(CustomerJwtAuthGuard)
  logout(
    @CurrentCustomer() user: RequestCustomerUser,
    @Body() body: { refreshToken?: string },
  ) {
    return this.auth.logout(user, body?.refreshToken);
  }

  @Get('me')
  @UseGuards(CustomerJwtAuthGuard)
  me(@CurrentCustomer() user: RequestCustomerUser) {
    return this.auth.me(user);
  }

  @Patch('me')
  @UseGuards(CustomerJwtAuthGuard)
  updateMe(
    @CurrentCustomer() user: RequestCustomerUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.auth.updateProfile(user, dto);
  }

  @Post('change-password')
  @UseGuards(CustomerJwtAuthGuard)
  changePassword(
    @CurrentCustomer() user: RequestCustomerUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.auth.changePassword(user, dto);
  }
}
