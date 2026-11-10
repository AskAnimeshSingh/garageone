import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import { CreateEstimationDto } from './dto/create-estimation.dto';
import { UpdateEstimationDto } from './dto/update-estimation.dto';
import { EstimationsService } from './estimations.service';

@Controller('estimations')
@RequirePermissions('estimations:read')
export class EstimationsController {
  constructor(private readonly estimations: EstimationsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.estimations.list(user.branchId);
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.estimations.get(user.branchId, id);
  }

  @Post()
  @RequirePermissions('estimations:write')
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateEstimationDto,
  ) {
    return this.estimations.create(user.branchId, dto, user);
  }

  @Patch(':id')
  @RequirePermissions('estimations:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateEstimationDto,
  ) {
    return this.estimations.update(user.branchId, id, dto);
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
