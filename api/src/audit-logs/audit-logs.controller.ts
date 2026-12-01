import {
  Controller,
  Get,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import type { RequestUser } from '../auth/auth.types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import {
  PermissionsMode,
  RequirePermissions,
} from '../common/decorators/permissions.decorator';
import {
  canSwitchWorkshops,
  readBranchFilter,
} from '../common/workshop-scope';
import { AuditLogsService } from './audit-logs.service';

@Controller('audit-logs')
@RequirePermissions('users:read', 'platform:admin')
@PermissionsMode('any')
export class AuditLogsController {
  constructor(private readonly auditLogs: AuditLogsService) {}

  @Get()
  list(
    @CurrentUser() user: RequestUser,
    @Query('limit') limit?: string,
    @Query('userId') userId?: string,
    @Query('action') action?: string,
    @Query('entity') entity?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    const n = limit ? Number.parseInt(limit, 10) : 100;
    const filter = readBranchFilter(user);
    const branchId =
      canSwitchWorkshops(user.role) && typeof filter !== 'string'
        ? undefined
        : typeof filter === 'string'
          ? filter
          : user.branchId;
    return this.auditLogs.list({
      limit: Number.isFinite(n) ? n : 100,
      userId,
      action,
      entity,
      dateFrom,
      dateTo,
      tenantId: user.tenantId,
      branchId,
    });
  }

  @Get('export')
  async export(
    @CurrentUser() user: RequestUser,
    @Query('format') format: 'pdf' | 'xlsx' = 'xlsx',
    @Query('userId') userId?: string,
    @Query('action') action?: string,
    @Query('entity') entity?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const filter = readBranchFilter(user);
    const branchId =
      canSwitchWorkshops(user.role) && typeof filter !== 'string'
        ? undefined
        : typeof filter === 'string'
          ? filter
          : user.branchId;
    const file = await this.auditLogs.export(format === 'pdf' ? 'pdf' : 'xlsx', {
      userId,
      action,
      entity,
      dateFrom,
      dateTo,
      limit: 500,
      tenantId: user.tenantId,
      branchId,
    });
    res?.setHeader('Content-Type', file.contentType);
    res?.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.filename}"`,
    );
    return new StreamableFile(file.buffer);
  }
}
