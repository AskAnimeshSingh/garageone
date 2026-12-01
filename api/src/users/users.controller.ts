import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import { CreateUserDto } from '../auth/dto/create-user.dto';
import { UpdateUserDto } from '../auth/dto/update-user.dto';
import { UsersService } from './users.service';

@Controller('users')
@RequirePermissions('users:read')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.users.list(user);
  }

  @Get('roles')
  @RequirePermissions('users:write')
  roles() {
    return [
      'GARAGE_OWNER',
      'SERVICE_ADVISOR',
      'CONTROLLER',
      'RECEPTIONIST',
      'CRM_EXECUTIVE',
      'PARTS_MANAGER',
      'PARTS_ADVISOR',
      'PARTS_COUNTER',
      'ACCOUNTANT',
      'HR_ADMIN',
      'TECHNICIAN',
      'QC_TESTER',
    ];
  }

  @Post()
  @RequirePermissions('users:write')
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateUserDto) {
    return this.users.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions('users:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.users.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('users:write')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.users.remove(user, id);
  }
}
