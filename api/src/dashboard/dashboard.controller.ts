import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
@RequirePermissions('dashboard:view')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('stats')
  stats(@CurrentUser() user: RequestUser) {
    return this.dashboard.stats(user.branchId);
  }
}
