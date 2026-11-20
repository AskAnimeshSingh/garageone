import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import {
  readBranchFilter,
  writeBranchId,
} from '../common/workshop-scope';
import { CreateInspectionDto } from './dto/create-inspection.dto';
import { UpdateInspectionDto } from './dto/update-inspection.dto';
import { InspectionsService } from './inspections.service';

@Controller('inspections')
@RequirePermissions('inspections:read')
export class InspectionsController {
  constructor(private readonly inspections: InspectionsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.inspections.list(readBranchFilter(user));
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.inspections.get(readBranchFilter(user), id);
  }

  @Post()
  @RequirePermissions('inspections:write')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateInspectionDto) {
    return this.inspections.create(writeBranchId(user), dto);
  }

  @Patch(':id')
  @RequirePermissions('inspections:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateInspectionDto,
  ) {
    return this.inspections.update(readBranchFilter(user), id, dto);
  }

  @Delete(':id')
  @RequirePermissions('inspections:write')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.inspections.remove(readBranchFilter(user), id);
  }
}
