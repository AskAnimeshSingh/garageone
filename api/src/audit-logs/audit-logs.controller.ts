import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { AuditLogsService } from './audit-logs.service';

@Controller('audit-logs')
@RequirePermissions('users:read')
export class AuditLogsController {
  constructor(private readonly auditLogs: AuditLogsService) {}

  @Get()
  list(@Query('limit') limit?: string) {
    const n = limit ? Number.parseInt(limit, 10) : 100;
    return this.auditLogs.list(Number.isFinite(n) ? n : 100);
  }
}
