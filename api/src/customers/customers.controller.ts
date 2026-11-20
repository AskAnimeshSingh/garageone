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
import {
  readBranchFilter,
  writeBranchId,
} from '../common/workshop-scope';
import type { RequestUser } from '../auth/auth.types';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { CustomersService } from './customers.service';

@Controller('customers')
@RequirePermissions('customers:read')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  list(@CurrentUser() user: RequestUser, @Query('q') q?: string) {
    return this.customers.list(readBranchFilter(user), q ?? '');
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.customers.get(readBranchFilter(user), id);
  }

  @Post()
  @RequirePermissions('customers:write')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateCustomerDto) {
    return this.customers.create(writeBranchId(user), dto);
  }

  @Patch(':id')
  @RequirePermissions('customers:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateCustomerDto,
  ) {
    return this.customers.update(readBranchFilter(user), id, dto);
  }

  @Delete(':id')
  @RequirePermissions('customers:write')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.customers.remove(readBranchFilter(user), id);
  }
}
