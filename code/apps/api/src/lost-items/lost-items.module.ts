import { Module } from '@nestjs/common';
import { LostItemsController } from './lost-items.controller.js';
import { LostItemsService } from './lost-items.service.js';
import { OwnerRecipients } from './owner-recipients.js';

@Module({
  controllers: [LostItemsController],
  providers: [LostItemsService, OwnerRecipients],
  exports: [LostItemsService, OwnerRecipients],
})
export class LostItemsModule {}
