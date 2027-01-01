import { Module } from '@nestjs/common';
import { CasesModule } from '../cases/cases.module.js';
import { FoundItemsModule } from '../found-items/found-items.module.js';
import { LostItemsModule } from '../lost-items/lost-items.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { SuggestionsModule } from '../suggestions/suggestions.module.js';
import { MyDataController } from './my-data.controller.js';
import { MyDataService } from './my-data.service.js';

// F1: ver, exportar e apagar os meus dados (US-04).
@Module({
  imports: [
    LostItemsModule,
    FoundItemsModule,
    CasesModule,
    SuggestionsModule,
    NotificationsModule,
  ],
  controllers: [MyDataController],
  providers: [MyDataService],
})
export class MyDataModule {}
