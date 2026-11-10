import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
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
    return this.repairOrders.list(user.branchId, q ?? '');
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.repairOrders.getDetail(user.branchId, id);
  }

  @Post()
  @RequirePermissions('repair_orders:write')
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateRepairOrderDto,
  ) {
    return this.repairOrders.create(user.branchId, dto, user);
  }

  @Patch(':id')
  @RequirePermissions('repair_orders:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateRepairOrderDto,
  ) {
    return this.repairOrders.update(user.branchId, id, dto);
  }

  @Patch(':id/status')
  @RequirePermissions('repair_orders:write')
  updateStatus(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateJobStatusDto,
  ) {
    return this.repairOrders.updateStatus(user.branchId, user.tenantId, id, dto);
  }

  @Post(':id/gate-pass')
  @RequirePermissions('repair_orders:write')
  issueGatePass(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() body: { notes?: string },
  ) {
    return this.repairOrders.issueGatePass(user.branchId, id, user, body?.notes);
  }
}
