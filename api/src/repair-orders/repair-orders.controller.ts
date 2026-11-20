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
import { CreateRepairOrderDto } from './dto/create-repair-order.dto';
import { UpdateJobStatusDto } from './dto/update-status.dto';
import { UpdateRepairOrderDto } from './dto/update-repair-order.dto';
import { RepairOrdersService } from './repair-orders.service';

@Controller('repair-orders')
@RequirePermissions('repair_orders:read')
export class RepairOrdersController {
  constructor(private readonly repairOrders: RepairOrdersService) {}

  @Get()
  list(@CurrentUser() user: RequestUser, @Query('q') q?: string) {
    return this.repairOrders.list(readBranchFilter(user), q ?? '');
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.repairOrders.getDetail(readBranchFilter(user), id);
  }

  @Post()
  @RequirePermissions('repair_orders:write')
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateRepairOrderDto,
  ) {
    return this.repairOrders.create(writeBranchId(user), dto, user);
  }

  @Patch(':id')
  @RequirePermissions('repair_orders:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateRepairOrderDto,
  ) {
    return this.repairOrders.update(readBranchFilter(user), id, dto);
  }

  @Patch(':id/status')
  @RequirePermissions('repair_orders:write')
  updateStatus(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateJobStatusDto,
  ) {
    return this.repairOrders.updateStatus(readBranchFilter(user), user.tenantId, id, dto);
  }

  @Post(':id/gate-pass')
  @RequirePermissions('repair_orders:write')
  issueGatePass(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() body: { notes?: string },
  ) {
    return this.repairOrders.issueGatePass(readBranchFilter(user), id, user, body?.notes);
  }

  @Delete(':id')
  @RequirePermissions('repair_orders:write')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.repairOrders.remove(readBranchFilter(user), id);
  }
}
