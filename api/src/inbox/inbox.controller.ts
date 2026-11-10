import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { RequestUser } from '../auth/auth.types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { InboxService } from './inbox.service';

@Controller('me/notifications')
export class InboxController {
  constructor(private readonly inbox: InboxService) {}

  @Get()
  list(
    @CurrentUser() user: RequestUser,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.inbox.list(user, {
      limit: limit ? Number.parseInt(limit, 10) : undefined,
      offset: offset ? Number.parseInt(offset, 10) : undefined,
    });
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: RequestUser) {
    return this.inbox.unreadCount(user);
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.inbox.markRead(user, id);
  }

  @Post('read-all')
  markAllRead(@CurrentUser() user: RequestUser) {
    return this.inbox.markAllRead(user);
  }

  @Delete()
  clearAll(@CurrentUser() user: RequestUser) {
    return this.inbox.clearAll(user);
  }

  @Delete(':id')
  clearOne(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.inbox.clearOne(user, id);
  }
}
