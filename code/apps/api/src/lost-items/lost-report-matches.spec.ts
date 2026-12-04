import { createEvent } from '../events/event.js';
import { InMemoryEventBus } from '../events/event-bus.js';
import type { SuggestionValidated } from '../notifications/suggestion-validated.js';
import type { LostItemsService } from './lost-items.service.js';
import { LostReportMatches } from './lost-report-matches.js';

describe('LostReportMatches', () => {
  it('marks the lost report when a suggestion is validated, once per event', async () => {
    const bus = new InMemoryEventBus();
    const lostItems = { markPossibleMatch: vi.fn().mockResolvedValue(true) };
    new LostReportMatches(
      bus,
      lostItems as unknown as LostItemsService,
    ).onModuleInit();
    const event = createEvent<SuggestionValidated>({
      type: 'SuggestionValidated',
      suggestionId: '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e',
      lostReportId: '6f1f1c62-2d5e-4c8e-9f4a-3f0b6d7a8e01',
      foundItemId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
      caseCode: 'CASO-K7Q4MZ',
      dropOffPoint: {
        name: 'Portaria H',
        openingHours: 'Todos os dias, 24 horas',
      },
    });

    await bus.publish(event);
    await bus.publish(event);

    expect(lostItems.markPossibleMatch).toHaveBeenCalledTimes(1);
    expect(lostItems.markPossibleMatch).toHaveBeenCalledWith(event);
  });
});
