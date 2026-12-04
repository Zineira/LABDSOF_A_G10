import { Module } from '@nestjs/common';
import { CustodyController } from './custody.controller.js';
import { FoundItemsController } from './found-items.controller.js';
import { FoundItemsService } from './found-items.service.js';

// F2: objetos em custódia (US-08), locais de entrega e categorias (EN-12, US-32).
@Module({
  controllers: [FoundItemsController, CustodyController],
  providers: [FoundItemsService],
  exports: [FoundItemsService],
})
export class FoundItemsModule {}
