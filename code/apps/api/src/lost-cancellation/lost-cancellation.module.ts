import { Module } from '@nestjs/common';
import { CasesModule } from '../cases/cases.module.js';
import { LostItemsModule } from '../lost-items/lost-items.module.js';
import { SuggestionsModule } from '../suggestions/suggestions.module.js';
import { LostCancellationController } from './lost-cancellation.controller.js';
import { LostCancellationService } from './lost-cancellation.service.js';

// F1: cancelar uma perda (US-07) precisa do balcão (F3) e das sugestões (F4), que já
// dependem do módulo das perdas. Por isso fica num módulo à parte, sem ciclos.
@Module({
  imports: [LostItemsModule, CasesModule, SuggestionsModule],
  controllers: [LostCancellationController],
  providers: [LostCancellationService],
})
export class LostCancellationModule {}
