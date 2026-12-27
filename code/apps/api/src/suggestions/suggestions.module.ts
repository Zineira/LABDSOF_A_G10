import { Module } from '@nestjs/common';
import { FoundItemsModule } from '../found-items/found-items.module.js';
import { LostItemsModule } from '../lost-items/lost-items.module.js';
import { SuggestionsForDesk } from './desk-adapters.js';
import { SuggestionsController } from './suggestions.controller.js';
import { SuggestionsService } from './suggestions.service.js';

// F4: sugestões de correspondência na api (US-12.2) e decisão do vigilante (US-14).
// Lê as perdas e os objetos pelos serviços do F1 e do F2, sem escrever nas tabelas deles.
// Dá ao balcão (F3) as sugestões validadas pelo código do caso (`SuggestionsForDesk`).
@Module({
  imports: [LostItemsModule, FoundItemsModule],
  controllers: [SuggestionsController],
  providers: [SuggestionsService, SuggestionsForDesk],
  exports: [SuggestionsForDesk, SuggestionsService],
})
export class SuggestionsModule {}
