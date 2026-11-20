import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import {
  readBranchFilter,
  writeBranchId,
} from '../common/workshop-scope';
import { CreateTechnicianDto } from './dto/create-technician.dto';
import { UpdateTechnicianDto } from './dto/update-technician.dto';
import { TechniciansService } from './technicians.service';

@Controller('technicians')
@RequirePermissions('technicians:read')
export class TechniciansController {
  constructor(private readonly technicians: TechniciansService) {}

  @Get()
  list(
    @CurrentUser() user: RequestUser,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.technicians.list(
      readBranchFilter(user),
      includeInactive === '1' || includeInactive === 'true',
    );
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.technicians.get(readBranchFilter(user), id);
  }

  @Post()
  @RequirePermissions('technicians:write')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateTechnicianDto) {
    return this.technicians.create(writeBranchId(user), dto);
  }

  @Patch(':id')
  @RequirePermissions('technicians:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateTechnicianDto,
  ) {
    return this.technicians.update(readBranchFilter(user), id, dto);
  }

  @Delete(':id')
  @RequirePermissions('technicians:write')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.technicians.remove(readBranchFilter(user), id);
  }
}
