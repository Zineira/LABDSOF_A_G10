import { ConfigService } from '@nestjs/config';
import { createEvent, type DomainEvent } from '../events/event.js';
import { EventPublisher, InMemoryEventBus } from '../events/event-bus.js';
import type {
  FoundItemRegistered,
  LostItemErased,
  LostItemReported,
  MatchSuggested,
} from './events.js';
import { MatchingConsumer } from './matching.consumer.js';
import { MatchingService } from './matching.service.js';
import { InMemoryProjectionStore } from './projection.js';
import { FallbackScorer, RuleScorer } from './scoring.js';

const lost = () =>
  createEvent<LostItemReported & DomainEvent>({
    type: 'LostItemReported',
    lostReportId: 'lost-1',
    category: 'carregadores',
    description: 'carregador branco',
    additionalDescription: 'com autocolante azul',
    locations: ['B201'],
    approximateLocation: false,
    lostBetween: { from: '2026-11-30T12:00:00Z', to: '2026-11-30T18:00:00Z' },
    correlationId: 'corr-1',
  });

const found = (overrides: Partial<FoundItemRegistered> = {}) =>
  createEvent<FoundItemRegistered & DomainEvent>({
    type: 'FoundItemRegistered',
    foundItemId: 'found-1',
    category: 'carregadores',
    description: 'carregador branco com autocolante azul',
    foundLocation: 'B201',
    foundAt: '2026-12-01T09:00:00Z',
    ...overrides,
  });

/** Um bus em memória que guarda o que foi publicado e pode falhar a pedido. */
class RecordingBus extends InMemoryEventBus {
  published: DomainEvent[] = [];
  failNext = false;

  async publish(event: DomainEvent): Promise<void> {
    if (event.type === 'MatchSuggested') {
      if (this.failNext) {
        this.failNext = false;
        throw new Error('Broker indisponível');
      }
      this.published.push(event);
    }
    await super.publish(event);
  }
}

function setup(threshold = 0.5) {
  const bus = new RecordingBus();
  const config = new ConfigService({
    MATCH_WINDOW_DAYS: 14,
    MATCH_SUGGESTION_THRESHOLD: threshold,
  });
  const matching = new MatchingService(
    new InMemoryProjectionStore(),
    new FallbackScorer(new RuleScorer(14)),
    config,
  );
  const consumer = new MatchingConsumer(
    matching,
    bus,
    bus as EventPublisher,
    config,
  );
  consumer.onModuleInit();
  return { bus, consumer };
}

const suggestions = (bus: RecordingBus) => bus.published as MatchSuggested[];

describe('MatchingConsumer (US-12.1, US-12.2)', () => {
  it('publishes a MatchSuggested when a loss and a found item match, in any order', async () => {
    const { bus } = setup();
    await bus.publish(found());
    await bus.publish(lost());

    expect(suggestions(bus)).toHaveLength(1);
    expect(suggestions(bus)[0]).toMatchObject({
      type: 'MatchSuggested',
      lostReportId: 'lost-1',
      foundItemId: 'found-1',
      score: { origin: 'RULES', version: 'rules-v1' },
    });
  });

  it('keeps the correlation id of the event that created the pair', async () => {
    const { bus } = setup();
    await bus.publish(found());
    await bus.publish(lost());

    expect(suggestions(bus)[0].correlationId).toBe('corr-1');
  });

  it('compares the extra details the owner gave, not only the first description', async () => {
    const { bus } = setup();
    await bus.publish(lost());
    await bus.publish(found());

    expect(suggestions(bus)[0].score.explanation).toMatch(/autocolante/);
  });

  it('does not suggest pairs below the threshold', async () => {
    // Mesmo edifício mas outra sala, sem palavras em comum: um par fraco.
    const { bus } = setup(0.9);
    await bus.publish(lost());
    await bus.publish(
      found({
        foundLocation: 'B105',
        description: 'transformador de portátil',
      }),
    );

    expect(suggestions(bus)).toEqual([]);
  });

  it('does not suggest the same pair twice for a repeated event', async () => {
    const { bus } = setup();
    const event = found();
    await bus.publish(lost());
    await bus.publish(event);
    await redeliver(bus, event);

    expect(suggestions(bus)).toHaveLength(1);
  });

  it('forgets an erased loss, even if its report is delivered again (US-04)', async () => {
    const { bus } = setup();
    const event = lost();
    await bus.publish(
      createEvent<LostItemErased & DomainEvent>({
        type: 'LostItemErased',
        lostReportId: 'lost-1',
      }),
    );
    await bus.publish(event);
    await bus.publish(found());

    expect(suggestions(bus)).toEqual([]);
  });

  it('stops suggesting a loss that was already known when it is erased (US-04)', async () => {
    const { bus } = setup();
    await bus.publish(lost());
    await bus.publish(
      createEvent<LostItemErased & DomainEvent>({
        type: 'LostItemErased',
        lostReportId: 'lost-1',
      }),
    );
    await bus.publish(found());

    expect(suggestions(bus)).toEqual([]);
  });

  it('suggests the pair again when the broker failed the first time', async () => {
    const { bus, consumer } = setup();
    await bus.publish(lost());
    const event = found();
    bus.failNext = true;

    await expect(consumer.consume(event)).rejects.toThrow('Broker');
    expect(suggestions(bus)).toEqual([]);

    // O broker volta a entregar o mesmo evento: a sugestão sai desta vez.
    await consumer.consume(event);
    expect(suggestions(bus)).toHaveLength(1);
  });
});

/** Entrega outra vez o mesmo evento, como o broker faz depois de uma falha. */
async function redeliver(bus: RecordingBus, event: DomainEvent) {
  await bus.publish(event);
}
