import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import type { RequestUser } from '../auth/auth.types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { SystemService } from './system.service';

@Controller('system')
export class SystemController {
  constructor(private readonly system: SystemService) {}

  @Public()
  @Get('branding')
  branding(
    @Query('tenantId') tenantId?: string,
    @Query('domain') domain?: string,
  ) {
    return this.system.getBranding(tenantId, domain);
  }

  @Public()
  @Get('branding/logo/:slot')
  async brandingLogo(
    @Param('slot') slot: string,
    @Query('tenantId') tenantId: string | undefined,
    @Query('domain') domain: string | undefined,
    @Res() res: Response,
  ) {
    if (
      slot !== 'sidebar' &&
      slot !== 'login' &&
      slot !== 'favicon' &&
      slot !== 'hero'
    ) {
      throw new BadRequestException(
        'slot must be sidebar, login, favicon, or hero',
      );
    }
    const file = await this.system.openLogoStream(slot, tenantId, domain);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    file.stream.pipe(res);
  }

  @Get('settings')
  @RequirePermissions('platform:admin')
  settings(@CurrentUser() user: RequestUser) {
    return this.system.getSettings(user);
  }

  @Patch('settings')
  @RequirePermissions('platform:admin')
  update(
    @CurrentUser() user: RequestUser,
    @Body()
    body: Record<string, unknown>,
  ) {
    return this.system.updateSettings(user, body as never);
  }

  @Post('logo')
  @RequirePermissions('platform:admin')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  uploadLogo(
    @CurrentUser() user: RequestUser,
    @Query('slot') slot: string,
    @UploadedFile()
    file: {
      originalname: string;
      mimetype: string;
      size: number;
      buffer: Buffer;
    },
  ) {
    const s =
      slot === 'login' ||
      slot === 'sidebar' ||
      slot === 'both' ||
      slot === 'favicon' ||
      slot === 'hero'
        ? slot
        : 'both';
    if (!file) throw new BadRequestException('file is required');
    return this.system.uploadLogo(user, s, file);
  }

  @Delete('logo')
  @RequirePermissions('platform:admin')
  clearLogo(
    @CurrentUser() user: RequestUser,
    @Query('slot') slot: string,
  ) {
    const s =
      slot === 'login' ||
      slot === 'sidebar' ||
      slot === 'both' ||
      slot === 'favicon' ||
      slot === 'hero'
        ? slot
        : 'both';
    return this.system.clearLogo(user, s);
  }

  @Post('mail/test')
  @RequirePermissions('platform:admin')
  testMail(
    @CurrentUser() user: RequestUser,
    @Body() body: { to?: string },
  ) {
    return this.system.testMail(user, body?.to);
  }

  @Post('cache/clear')
  @RequirePermissions('platform:admin')
  clearCache(@CurrentUser() user: RequestUser) {
    return this.system.clearCache(user);
  }
}
