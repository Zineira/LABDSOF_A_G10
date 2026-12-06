import { Module } from '@nestjs/common';
import { OwnerNames, ResolveOnHandover } from './desk-adapters.js';
import { LostItemsController } from './lost-items.controller.js';
import { LostItemsService } from './lost-items.service.js';
import { LostReportMatches } from './lost-report-matches.js';
import { MyLostItemsController } from './my-lost-items.controller.js';
import { OwnerRecipients } from './owner-recipients.js';

@Module({
  controllers: [LostItemsController, MyLostItemsController],
  providers: [
    LostItemsService,
    LostReportMatches,
    OwnerRecipients,
    OwnerNames,
    ResolveOnHandover,
  ],
  exports: [LostItemsService, OwnerRecipients, OwnerNames, ResolveOnHandover],
})
export class LostItemsModule {}
