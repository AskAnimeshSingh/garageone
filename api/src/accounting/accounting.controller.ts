import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import {
  readBranchFilter,
  writeBranchId,
} from '../common/workshop-scope';
import { AccountingService } from './accounting.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { CreatePaymentDto } from './dto/create-payment.dto';

@Controller()
export class AccountingController {
  constructor(private readonly accounting: AccountingService) {}

  @Get('invoices')
  @RequirePermissions('accounting:read')
  listInvoices(@CurrentUser() user: RequestUser) {
    return this.accounting.listInvoices(readBranchFilter(user));
  }

  @Get('invoices/:id')
  @RequirePermissions('accounting:read')
  getInvoice(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.accounting.getInvoice(readBranchFilter(user), id);
  }

  @Post('invoices')
  @RequirePermissions('accounting:write')
  createInvoice(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateInvoiceDto,
  ) {
    return this.accounting.createInvoice(writeBranchId(user), dto);
  }

  @Post('invoices/from-repair-order/:roId')
  @RequirePermissions('accounting:write')
  createFromRepairOrder(
    @CurrentUser() user: RequestUser,
    @Param('roId') roId: string,
    @Body() body?: { email?: boolean },
  ) {
    return this.accounting.createInvoiceFromRepairOrder(readBranchFilter(user), roId, {
      autoEmail: body?.email !== false,
      tenantId: user.tenantId,
    });
  }

  @Post('invoices/:id/email')
  @RequirePermissions('accounting:write')
  emailInvoice(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.accounting.emailInvoice(readBranchFilter(user), id, user.tenantId);
  }

  @Post('invoices/:id/payments')
  @RequirePermissions('accounting:write')
  addPayment(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.accounting.addPayment(readBranchFilter(user), id, dto);
  }

  @Get('ledger')
  @RequirePermissions('accounting:read')
  ledger(@CurrentUser() user: RequestUser) {
    return this.accounting.ledger(readBranchFilter(user));
  }

  @Get('accounting/summary')
  @RequirePermissions('accounting:read')
  summary(@CurrentUser() user: RequestUser) {
    return this.accounting.summary(readBranchFilter(user));
  }
}
