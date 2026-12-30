import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { FoundItemRegistered, LostItemReported } from './events.js';
import { MatchingService } from './matching.service.js';
import { InMemoryProjectionStore } from './projection.js';
import { FallbackScorer, RuleScorer } from './scoring.js';

// Eventos falsos: o broker (EN-04) ainda não existe e os contratos (EN-07) são provisórios.
function lostEvent(
  overrides: Partial<LostItemReported> = {},
): LostItemReported {
  return {
    type: 'LostItemReported',
    eventId: 'e-lost-1',
    lostReportId: 'lost-1',
    category: 'carregadores',
    description: 'carregador branco',
    locations: ['B201'],
    approximateLocation: false,
    lostBetween: { from: '2026-11-30T12:00:00Z', to: '2026-11-30T18:00:00Z' },
    ...overrides,
  };
}

function foundEvent(
  overrides: Partial<FoundItemRegistered> = {},
): FoundItemRegistered {
  return {
    type: 'FoundItemRegistered',
    eventId: 'e-found-1',
    foundItemId: 'found-1',
    category: 'carregadores',
    description: 'carregador branco com autocolante azul',
    foundLocation: 'B105',
    foundAt: '2026-12-01T09:00:00Z',
    ...overrides,
  };
}

function newService() {
  return new MatchingService(
    new InMemoryProjectionStore(),
    new FallbackScorer(new RuleScorer(14)),
    new ConfigService({ MATCH_WINDOW_DAYS: 14 }),
  );
}

describe('MatchingService', () => {
  it('pairs a loss with a found item that arrives later, whatever the order', async () => {
    const service = newService();

    expect(await service.handle(lostEvent())).toEqual([]);
    expect(await service.handle(foundEvent())).toMatchObject([
      { lostReportId: 'lost-1', foundItemId: 'found-1' },
    ]);
  });

  it('also pairs when the found item comes first', async () => {
    const service = newService();
    await service.handle(foundEvent());

    expect(await service.handle(lostEvent())).toMatchObject([
      { lostReportId: 'lost-1', foundItemId: 'found-1' },
    ]);
  });

  it('does not create candidates again for the same event', async () => {
    const service = newService();
    await service.handle(lostEvent());
    await service.handle(foundEvent());

    expect(await service.handle(foundEvent())).toEqual([]);
  });

  it('does not repeat a pair when a report is updated with a new event', async () => {
    const service = newService();
    await service.handle(lostEvent());
    await service.handle(foundEvent());

    expect(await service.handle(lostEvent({ eventId: 'e-lost-2' }))).toEqual(
      [],
    );
  });

  it('scores the pairs again when the loss is edited (US-07)', async () => {
    const service = newService();
    await service.handle(lostEvent());
    await service.handle(foundEvent());

    const edited = lostEvent({
      eventId: 'e-lost-2',
      description: 'carregador branco com autocolante azul',
    });

    expect(await service.handle(edited)).toMatchObject([
      { lostReportId: 'lost-1', foundItemId: 'found-1' },
    ]);
    expect(await service.handle({ ...edited, eventId: 'e-lost-3' })).toEqual(
      [],
    );
  });

  it('leaves out items of another category, building or time', async () => {
    const service = newService();
    await service.handle(lostEvent());

    expect(
      await service.handle(
        foundEvent({ eventId: 'a', foundItemId: 'f-a', category: 'chaves' }),
      ),
    ).toEqual([]);
    expect(
      await service.handle(
        foundEvent({ eventId: 'b', foundItemId: 'f-b', foundLocation: 'H104' }),
      ),
    ).toEqual([]);
    expect(
      await service.handle(
        foundEvent({
          eventId: 'c',
          foundItemId: 'f-c',
          foundAt: '2026-10-01T09:00:00Z',
        }),
      ),
    ).toEqual([]);
  });
});

describe('matching module', () => {
  it('stays independent from the assistant: nothing in matching/ imports chat/', () => {
    const dir = import.meta.dirname;
    const sources = readdirSync(dir).filter((file) => file.endsWith('.ts'));
    for (const file of sources) {
      expect(readFileSync(join(dir, file), 'utf8')).not.toMatch(
        /from '\.\.\/chat\//,
      );
    }
  });
});

describe('MatchingService scoring (US-13)', () => {
  it('scores each new candidate by rules and marks the origin', async () => {
    const service = newService();
    await service.handle(lostEvent());
    const [candidate] = await service.handle(foundEvent());

    expect(candidate.score).toMatchObject({
      origin: 'RULES',
      version: 'rules-v1',
    });
    expect(candidate.score.value).toBeGreaterThan(0.5);
    expect(candidate.score.explanation).toContain(
      'palavras em comum: carregador, branco',
    );
  });
});
