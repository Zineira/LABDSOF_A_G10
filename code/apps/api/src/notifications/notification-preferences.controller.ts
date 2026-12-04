import { Body, Controller, Get, Put } from '@nestjs/common';
import { CurrentUserId } from '../auth/current-user.js';
import { NotificationPreferencesDto } from './dto/notification-preferences.dto.js';
import { NotificationPreferencesService } from './notification-preferences.service.js';

/** As preferências de notificação de quem faz o pedido (US-19). */
@Controller('me/notification-preferences')
export class NotificationPreferencesController {
  constructor(private readonly preferences: NotificationPreferencesService) {}

  @Get()
  get(@CurrentUserId() userId: string) {
    return this.preferences.get(userId);
  }

  @Put()
  set(
    @CurrentUserId() userId: string,
    @Body() preferences: NotificationPreferencesDto,
  ) {
    return this.preferences.set(userId, preferences);
  }
}
