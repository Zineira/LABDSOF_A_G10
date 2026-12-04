import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module.js';
import { MatchNotificationsService } from './match-notifications.service.js';
import { NotificationCenterController } from './notification-center.controller.js';
import { NotificationCenterService } from './notification-center.service.js';
import { NotificationPreferencesController } from './notification-preferences.controller.js';
import { NotificationPreferencesService } from './notification-preferences.service.js';
import { Recipients, TestRecipients } from './recipients.js';

@Module({
  imports: [MailModule],
  controllers: [
    NotificationCenterController,
    NotificationPreferencesController,
  ],
  providers: [
    MatchNotificationsService,
    NotificationCenterService,
    NotificationPreferencesService,
    // Trocar pela implementação real quando a perda tiver dono (US-01).
    { provide: Recipients, useClass: TestRecipients },
  ],
})
export class NotificationsModule {}
