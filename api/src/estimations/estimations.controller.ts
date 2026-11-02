import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import { CreateEstimationDto } from './dto/create-estimation.dto';
import { EstimationsService } from './estimations.service';

@Controller('estimations')
@RequirePermissions('estimations:read')
export class EstimationsController {
  constructor(private readonly estimations: EstimationsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.estimations.list(user.branchId);
  }

  @Post()
  @RequirePermissions('estimations:write')
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateEstimationDto,
  ) {
    return this.estimations.create(user.branchId, dto, user);
  }

  @Post(':id/approve')
  @RequirePermissions('estimations:write')
  approve(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.estimations.approve(user.branchId, id, user);
  }

  @Post(':id/deny')
  @RequirePermissions('estimations:write')
  deny(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.estimations.deny(user.branchId, id);
  }
}
