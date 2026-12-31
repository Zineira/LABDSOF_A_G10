import { Module } from '@nestjs/common';
import { CustodyController } from './custody.controller.js';
import { FoundItemsController } from './found-items.controller.js';
import { FoundItemsService } from './found-items.service.js';
import { FoundItemPhotosController } from './photos/found-item-photos.controller.js';
import { FoundItemPhotosService } from './photos/found-item-photos.service.js';

// F2: objetos em custódia (US-08) e as suas fotos (US-08.2), locais de entrega e
// categorias (EN-12, US-32).
@Module({
  controllers: [
    FoundItemsController,
    FoundItemPhotosController,
    CustodyController,
  ],
  providers: [FoundItemsService, FoundItemPhotosService],
  exports: [FoundItemsService],
})
export class FoundItemsModule {}
