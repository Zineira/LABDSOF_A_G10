import { Module } from '@nestjs/common';
import { LostItemsController } from './lost-items.controller.js';
import { LostItemsService } from './lost-items.service.js';
import { LostReportMatches } from './lost-report-matches.js';
import { MyLostItemsController } from './my-lost-items.controller.js';

@Module({
  controllers: [LostItemsController, MyLostItemsController],
  providers: [LostItemsService, LostReportMatches],
  exports: [LostItemsService],
})
export class LostItemsModule {}
