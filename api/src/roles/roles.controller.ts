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
import { RolesService } from './roles.service';

@Controller('roles')
@RequirePermissions('users:read')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.roles.list(user);
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.roles.get(user, id);
  }

  @Post()
  @RequirePermissions('users:write')
  create(
    @CurrentUser() user: RequestUser,
    @Body()
    body: { name: string; description?: string; permissions: string[] },
  ) {
    return this.roles.create(user, body);
  }

  @Post(':id/duplicate')
  @RequirePermissions('users:write')
  duplicate(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.roles.duplicate(user, id);
  }

  @Patch(':id')
  @RequirePermissions('users:write')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      description?: string;
      permissions?: string[];
      isActive?: boolean;
    },
  ) {
    return this.roles.update(user, id, body);
  }

  @Delete(':id')
  @RequirePermissions('users:write')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.roles.remove(user, id);
  }
}
