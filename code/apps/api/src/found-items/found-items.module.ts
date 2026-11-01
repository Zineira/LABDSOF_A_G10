import { Module } from '@nestjs/common';
import { FoundItemsService } from './found-items.service.js';

@Module({
  providers: [FoundItemsService],
  exports: [FoundItemsService],
})
export class FoundItemsModule {}
