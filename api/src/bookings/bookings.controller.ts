import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import {
  readBranchFilter,
  writeBranchId,
} from '../common/workshop-scope';
import { BookingsService } from './bookings.service';
import { ConvertBookingDto } from './dto/convert-booking.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';

@Controller('bookings')
@RequirePermissions('bookings:read')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.bookings.list(readBranchFilter(user));
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.bookings.get(readBranchFilter(user), id);
  }

  @Post()
  @RequirePermissions('bookings:write')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateBookingDto) {
    return this.bookings.create(writeBranchId(user), dto);
  }

  @Patch(':id')
  @RequirePermissions('bookings:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateBookingDto,
  ) {
    return this.bookings.update(readBranchFilter(user), id, dto);
  }

  @Post(':id/convert')
  @RequirePermissions('bookings:write')
  convert(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: ConvertBookingDto,
  ) {
    return this.bookings.convert(readBranchFilter(user), id, dto, user);
  }

  @Delete(':id')
  @RequirePermissions('bookings:write')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.bookings.remove(readBranchFilter(user), id);
  }
}
