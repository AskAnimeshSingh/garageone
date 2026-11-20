import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { readBranchFilter } from '../common/workshop-scope';
import type { RequestUser } from '../auth/auth.types';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
@RequirePermissions('dashboard:view')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('stats')
  stats(
    @CurrentUser() user: RequestUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const filter = readBranchFilter(user);
    const byBranch = typeof filter !== 'string';
    return this.dashboard.stats(filter, { byBranch, from, to });
  }
}
