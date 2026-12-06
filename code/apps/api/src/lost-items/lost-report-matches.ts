import { Injectable, OnModuleInit } from '@nestjs/common';
import { EventSubscriber } from '../events/event-bus.js';
import type { SuggestionValidated } from '../notifications/suggestion-validated.js';
import { LostItemsService } from './lost-items.service.js';

/**
 * Quando o vigilante valida uma sugestão, a perda passa a «Possível correspondência»
 * (US-06). Consumidor próprio da F1, ao lado do aviso da F5: cada um recebe o evento.
 */
@Injectable()
export class LostReportMatches implements OnModuleInit {
  constructor(
    private readonly events: EventSubscriber,
    private readonly lostItems: LostItemsService,
  ) {}

  onModuleInit() {
    this.events.subscribe<SuggestionValidated>(
      'SuggestionValidated',
      'lost-reports',
      async (event) => {
        await this.lostItems.markPossibleMatch(event);
      },
    );
  }
}
