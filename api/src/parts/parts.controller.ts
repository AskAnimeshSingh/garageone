import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import { CreatePartDto } from './dto/create-part.dto';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { IssuePartDto } from './dto/issue-part.dto';
import { UpdatePartDto } from './dto/update-part.dto';
import { PartsService } from './parts.service';

@Controller()
export class PartsController {
  constructor(private readonly parts: PartsService) {}

  @Get('parts')
  @RequirePermissions('parts:read')
  listParts(@CurrentUser() user: RequestUser) {
    return this.parts.listParts(user.branchId);
  }

  @Post('parts')
  @RequirePermissions('parts:write')
  createPart(@CurrentUser() user: RequestUser, @Body() dto: CreatePartDto) {
    return this.parts.createPart(user.branchId, dto);
  }

  @Post('parts/issue')
  @RequirePermissions('parts:write')
  issuePart(@CurrentUser() user: RequestUser, @Body() dto: IssuePartDto) {
    return this.parts.issuePart(user.branchId, dto);
  }

  @Patch('parts/:id')
  @RequirePermissions('parts:write')
  updatePart(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdatePartDto,
  ) {
    return this.parts.updatePart(user.branchId, id, dto);
  }

  @Get('suppliers')
  @RequirePermissions('suppliers:read')
  listSuppliers(@CurrentUser() user: RequestUser) {
    return this.parts.listSuppliers(user.branchId);
  }

  @Post('suppliers')
  @RequirePermissions('suppliers:write')
  createSupplier(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateSupplierDto,
  ) {
    return this.parts.createSupplier(user.branchId, dto);
  }

  @Get('purchase-orders')
  @RequirePermissions('purchase_orders:read')
  listPos(@CurrentUser() user: RequestUser) {
    return this.parts.listPurchaseOrders(user.branchId);
  }

  @Post('purchase-orders')
  @RequirePermissions('purchase_orders:write')
  createPo(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreatePurchaseOrderDto,
  ) {
    return this.parts.createPurchaseOrder(user.branchId, dto);
  }

  @Post('purchase-orders/:id/receive')
  @RequirePermissions('purchase_orders:write')
  receivePo(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.parts.receivePurchaseOrder(user.branchId, id);
  }
}
