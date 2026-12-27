import { Module } from '@nestjs/common';
import { FoundItemsModule } from '../found-items/found-items.module.js';
import { OwnerNames, ResolveOnHandover } from '../lost-items/desk-adapters.js';
import { LostItemsModule } from '../lost-items/lost-items.module.js';
import { SuggestionsForDesk } from '../suggestions/desk-adapters.js';
import { SuggestionsModule } from '../suggestions/suggestions.module.js';
import { CasesController } from './cases.controller.js';
import { CasesService } from './cases.service.js';
import { DeskConfirmationsController } from './desk-confirmations.controller.js';
import { DeskConfirmationsService } from './desk-confirmations.service.js';
import { LostReportOwners } from './lost-report-owners.js';
import { LostReportResolver } from './lost-report-resolver.js';
import { ValidatedSuggestions } from './validated-suggestions.js';

// F3: o balcão (US-20, US-21, US-24). As sugestões validadas vêm da F4; o dono da perda
// e o seu estado, da F1.
@Module({
  imports: [LostItemsModule, FoundItemsModule, SuggestionsModule],
  controllers: [CasesController, DeskConfirmationsController],
  providers: [
    CasesService,
    DeskConfirmationsService,
    { provide: ValidatedSuggestions, useExisting: SuggestionsForDesk },
    { provide: LostReportOwners, useExisting: OwnerNames },
    { provide: LostReportResolver, useExisting: ResolveOnHandover },
  ],
  exports: [DeskConfirmationsService],
})
export class CasesModule {}
