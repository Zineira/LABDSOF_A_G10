import { Module } from '@nestjs/common';
import { FoundItemsModule } from '../found-items/found-items.module.js';
import { LostItemsModule } from '../lost-items/lost-items.module.js';
import { SuggestionsForDesk } from '../suggestions/desk-adapters.js';
import { SuggestionsModule } from '../suggestions/suggestions.module.js';
import { CasesController } from './cases.controller.js';
import { CasesService } from './cases.service.js';
import { DeskConfirmationsController } from './desk-confirmations.controller.js';
import { DeskConfirmationsService } from './desk-confirmations.service.js';
import { LostReportOwners, NoLostReportOwners } from './lost-report-owners.js';
import {
  LostReportResolver,
  NoLostReportResolver,
} from './lost-report-resolver.js';
import { ValidatedSuggestions } from './validated-suggestions.js';

// F3: o balcão (US-20, US-21, US-24). As sugestões validadas vêm da F4. O dono da perda
// e o seu estado (F1) ainda não existem: entram as implementações provisórias, com a
// mesma interface (regra 3 das fatias).
@Module({
  imports: [LostItemsModule, FoundItemsModule, SuggestionsModule],
  controllers: [CasesController, DeskConfirmationsController],
  providers: [
    CasesService,
    DeskConfirmationsService,
    { provide: ValidatedSuggestions, useExisting: SuggestionsForDesk },
    { provide: LostReportOwners, useClass: NoLostReportOwners },
    { provide: LostReportResolver, useClass: NoLostReportResolver },
  ],
})
export class CasesModule {}
