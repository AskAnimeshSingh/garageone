import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import {
  readBranchFilter,
  writeBranchId,
} from '../common/workshop-scope';
import { CreateEstimationDto } from './dto/create-estimation.dto';
import { UpdateEstimationDto } from './dto/update-estimation.dto';
import { EstimationsService } from './estimations.service';

@Controller('estimations')
@RequirePermissions('estimations:read')
export class EstimationsController {
  constructor(private readonly estimations: EstimationsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.estimations.list(readBranchFilter(user));
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.estimations.get(readBranchFilter(user), id);
  }

  @Post()
  @RequirePermissions('estimations:write')
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateEstimationDto,
  ) {
    return this.estimations.create(writeBranchId(user), dto, user);
  }

  @Patch(':id')
  @RequirePermissions('estimations:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateEstimationDto,
  ) {
    return this.estimations.update(readBranchFilter(user), id, dto);
  }

  @Post(':id/approve')
  @RequirePermissions('estimations:write')
  approve(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.estimations.approve(readBranchFilter(user), id, user);
  }

  @Post(':id/deny')
  @RequirePermissions('estimations:write')
  deny(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.estimations.deny(readBranchFilter(user), id);
  }

  @Delete(':id')
  @RequirePermissions('estimations:write')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.estimations.remove(readBranchFilter(user), id);
  }
}
