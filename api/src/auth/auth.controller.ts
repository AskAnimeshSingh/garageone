import { Body, Controller, Get, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { RequestUser } from './auth.types';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { TotpDto } from './dto/two-fa.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get('me')
  me(@CurrentUser() user: RequestUser) {
    return this.auth.me(user.id);
  }

  @Post('2fa/setup')
  setup2fa(@CurrentUser() user: RequestUser) {
    return this.auth.setup2fa(user.id);
  }

  @Post('2fa/enable')
  enable2fa(@CurrentUser() user: RequestUser, @Body() dto: TotpDto) {
    return this.auth.enable2fa(user.id, dto.totp);
  }

  @Post('2fa/verify')
  verify2fa(@CurrentUser() user: RequestUser, @Body() dto: TotpDto) {
    return this.auth.verify2fa(user.id, dto.totp);
  }
}
