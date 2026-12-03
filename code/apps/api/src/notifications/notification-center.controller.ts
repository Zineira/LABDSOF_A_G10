import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUserId } from '../auth/current-user.js';
import { NotificationCenterService } from './notification-center.service.js';

/** As notificações de quem faz o pedido (US-18). Nunca as de outra pessoa. */
@Controller('me/notifications')
export class NotificationCenterController {
  constructor(private readonly center: NotificationCenterService) {}

  @Get()
  list(@CurrentUserId() userId: string) {
    return this.center.list(userId);
  }

  @Get('unread-count')
  unreadCount(@CurrentUserId() userId: string) {
    return this.center.unreadCount(userId);
  }

  @Post(':id/read')
  @HttpCode(200)
  open(
    @CurrentUserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.center.open(userId, id);
  }
}
