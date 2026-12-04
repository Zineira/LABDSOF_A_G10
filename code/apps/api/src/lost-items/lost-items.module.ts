import { Module } from '@nestjs/common';
import { OwnerNames, ResolveOnHandover } from './desk-adapters.js';
import { LostItemsController } from './lost-items.controller.js';
import { LostItemsService } from './lost-items.service.js';
import { OwnerRecipients } from './owner-recipients.js';

@Module({
  controllers: [LostItemsController],
  providers: [LostItemsService, OwnerRecipients, OwnerNames, ResolveOnHandover],
  exports: [LostItemsService, OwnerRecipients, OwnerNames, ResolveOnHandover],
})
export class LostItemsModule {}
