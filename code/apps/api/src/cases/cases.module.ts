import { Module } from '@nestjs/common';
import { FoundItemsModule } from '../found-items/found-items.module.js';
import { LostItemsModule } from '../lost-items/lost-items.module.js';
import { CasesController } from './cases.controller.js';
import { CasesService } from './cases.service.js';
import { LostReportOwners, NoLostReportOwners } from './lost-report-owners.js';
import {
  NoValidatedSuggestions,
  ValidatedSuggestions,
} from './validated-suggestions.js';

// F3: o balcão (US-20). As sugestões validadas (F4) e o dono da perda (F1) ainda não
// existem: entram as implementações provisórias, com a mesma interface.
@Module({
  imports: [LostItemsModule, FoundItemsModule],
  controllers: [CasesController],
  providers: [
    CasesService,
    { provide: ValidatedSuggestions, useClass: NoValidatedSuggestions },
    { provide: LostReportOwners, useClass: NoLostReportOwners },
  ],
})
export class CasesModule {}
