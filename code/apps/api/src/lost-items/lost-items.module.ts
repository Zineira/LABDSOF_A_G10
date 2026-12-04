import { Module } from '@nestjs/common';
import { LostItemsController } from './lost-items.controller.js';
import { LostItemsService } from './lost-items.service.js';
import { LostReportMatches } from './lost-report-matches.js';
import { MyLostItemsController } from './my-lost-items.controller.js';
import { OwnerRecipients } from './owner-recipients.js';

@Module({
  controllers: [LostItemsController, MyLostItemsController],
  providers: [LostItemsService, LostReportMatches, OwnerRecipients],
  exports: [LostItemsService, OwnerRecipients],
})
export class LostItemsModule {}
