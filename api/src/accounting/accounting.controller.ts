import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import { AccountingService } from './accounting.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { CreatePaymentDto } from './dto/create-payment.dto';

@Controller()
export class AccountingController {
  constructor(private readonly accounting: AccountingService) {}

  @Get('invoices')
  @RequirePermissions('accounting:read')
  listInvoices(@CurrentUser() user: RequestUser) {
    return this.accounting.listInvoices(user.branchId);
  }

  @Post('invoices')
  @RequirePermissions('accounting:write')
  createInvoice(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateInvoiceDto,
  ) {
    return this.accounting.createInvoice(user.branchId, dto);
  }

  @Post('invoices/from-repair-order/:roId')
  @RequirePermissions('accounting:write')
  createFromRepairOrder(
    @CurrentUser() user: RequestUser,
    @Param('roId') roId: string,
  ) {
    return this.accounting.createInvoiceFromRepairOrder(user.branchId, roId);
  }

  @Post('invoices/:id/payments')
  @RequirePermissions('accounting:write')
  addPayment(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.accounting.addPayment(user.branchId, id, dto);
  }

  @Get('ledger')
  @RequirePermissions('accounting:read')
  ledger(@CurrentUser() user: RequestUser) {
    return this.accounting.ledger(user.branchId);
  }

  @Get('accounting/summary')
  @RequirePermissions('accounting:read')
  summary(@CurrentUser() user: RequestUser) {
    return this.accounting.summary(user.branchId);
  }
}
