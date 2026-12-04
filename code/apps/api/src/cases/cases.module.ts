import { Module } from '@nestjs/common';
import { FoundItemsModule } from '../found-items/found-items.module.js';
import { OwnerNames, ResolveOnHandover } from '../lost-items/desk-adapters.js';
import { LostItemsModule } from '../lost-items/lost-items.module.js';
import { CasesController } from './cases.controller.js';
import { CasesService } from './cases.service.js';
import { DeskConfirmationsController } from './desk-confirmations.controller.js';
import { DeskConfirmationsService } from './desk-confirmations.service.js';
import { LostReportOwners } from './lost-report-owners.js';
import { LostReportResolver } from './lost-report-resolver.js';
import {
  NoValidatedSuggestions,
  ValidatedSuggestions,
} from './validated-suggestions.js';

// F3: o balcão (US-20, US-21, US-24). As sugestões validadas (F4), o dono da perda e o
// seu estado (F1) ainda não existem: entram as implementações provisórias, com a mesma
// interface (regra 3 das fatias).
@Module({
  imports: [LostItemsModule, FoundItemsModule],
  controllers: [CasesController, DeskConfirmationsController],
  providers: [
    CasesService,
    DeskConfirmationsService,
    { provide: ValidatedSuggestions, useClass: NoValidatedSuggestions },
    { provide: LostReportOwners, useExisting: OwnerNames },
    { provide: LostReportResolver, useExisting: ResolveOnHandover },
  ],
})
export class CasesModule {}
