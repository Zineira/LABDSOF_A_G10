import { Module } from '@nestjs/common';
import { FoundItemsModule } from '../found-items/found-items.module.js';
import { LostItemsModule } from '../lost-items/lost-items.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { SuggestionsModule } from '../suggestions/suggestions.module.js';
import { RetentionPolicy } from './retention-policy.js';
import { RetentionService } from './retention.service.js';

// F3: prazos de retenção (US-25).
@Module({
  imports: [
    LostItemsModule,
    FoundItemsModule,
    SuggestionsModule,
    NotificationsModule,
  ],
  providers: [RetentionPolicy, RetentionService],
})
export class RetentionModule {}
