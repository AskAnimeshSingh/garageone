import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import { ReportsService } from './reports.service';

@Controller('reports')
@RequirePermissions('dashboard:view')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('operations')
  operations(@CurrentUser() user: RequestUser) {
    return this.reports.operations(user.branchId);
  }
}
