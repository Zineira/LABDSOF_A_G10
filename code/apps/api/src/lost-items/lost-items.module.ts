import { Module } from '@nestjs/common';
import { LostItemsController } from './lost-items.controller.js';
import { LostItemsService } from './lost-items.service.js';

@Module({
  controllers: [LostItemsController],
  providers: [LostItemsService],
  exports: [LostItemsService],
})
export class LostItemsModule {}
