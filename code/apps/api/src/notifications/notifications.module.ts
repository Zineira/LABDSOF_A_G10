import { Module } from '@nestjs/common';
import { LostItemsModule } from '../lost-items/lost-items.module.js';
import { OwnerRecipients } from '../lost-items/owner-recipients.js';
import { MailModule } from '../mail/mail.module.js';
import { MatchNotificationsService } from './match-notifications.service.js';
import { NotificationCenterController } from './notification-center.controller.js';
import { NotificationCenterService } from './notification-center.service.js';
import { NotificationPreferencesController } from './notification-preferences.controller.js';
import { NotificationPreferencesService } from './notification-preferences.service.js';
import { Recipients } from './recipients.js';

@Module({
  imports: [MailModule, LostItemsModule],
  controllers: [
    NotificationCenterController,
    NotificationPreferencesController,
  ],
  providers: [
    MatchNotificationsService,
    NotificationCenterService,
    NotificationPreferencesService,
    // O dono da perda (F1). O `TestRecipients` fica para os testes.
    { provide: Recipients, useExisting: OwnerRecipients },
  ],
  // Para a tarefa de retenção (US-25) e para «Os meus dados» (US-04).
  exports: [NotificationCenterService, NotificationPreferencesService],
})
export class NotificationsModule {}
