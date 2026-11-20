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
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { VehiclesService } from './vehicles.service';

@Controller('vehicles')
@RequirePermissions('vehicles:read')
export class VehiclesController {
  constructor(private readonly vehicles: VehiclesService) {}

  @Get()
  list(
    @CurrentUser() user: RequestUser,
    @Query('customerId') customerId?: string,
  ) {
    return this.vehicles.list(readBranchFilter(user), customerId);
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.vehicles.get(readBranchFilter(user), id);
  }

  @Post()
  @RequirePermissions('vehicles:write')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateVehicleDto) {
    return this.vehicles.create(writeBranchId(user), dto);
  }

  @Patch(':id')
  @RequirePermissions('vehicles:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateVehicleDto,
  ) {
    return this.vehicles.update(readBranchFilter(user), id, dto);
  }

  @Delete(':id')
  @RequirePermissions('vehicles:write')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.vehicles.remove(readBranchFilter(user), id);
  }
}
