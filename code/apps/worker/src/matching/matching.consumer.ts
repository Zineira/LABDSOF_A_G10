import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createEvent } from '../events/event.js';
import { EventPublisher, EventSubscriber } from '../events/event-bus.js';
import { runWithCorrelationId } from '../logging/correlation.js';
import type {
  FoundItemRegistered,
  LostItemErased,
  LostItemReported,
  MatchingEvent,
  MatchSuggested,
} from './events.js';
import { MatchingService, type ScoredCandidate } from './matching.service.js';

/** Nome do consumidor: é o nome da fila no broker (`worker.matching`). */
export const MATCHING_CONSUMER = 'matching';

/**
 * Liga a correspondência ao broker (US-12.1): recebe as perdas e os objetos novos e
 * publica um `MatchSuggested` por cada par com pontuação acima do limiar (US-12.2).
 *
 * O limiar (`MATCH_SUGGESTION_THRESHOLD`, 0,5 por omissão) é provisório: o doc 11
 * deixa-o em aberto e fecha-se com os resultados do EV-02.
 * Nenhuma sugestão avisa ninguém: só a api a mostra ao vigilante, que a valida (US-14).
 */
@Injectable()
export class MatchingConsumer implements OnModuleInit {
  private readonly logger = new Logger(MatchingConsumer.name);
  private readonly threshold: number;

  constructor(
    private readonly matching: MatchingService,
    private readonly subscriber: EventSubscriber,
    private readonly publisher: EventPublisher,
    config: ConfigService,
  ) {
    this.threshold = Number(config.get('MATCH_SUGGESTION_THRESHOLD', 0.5));
  }

  onModuleInit() {
    this.subscriber.subscribe<LostItemReported & { occurredAt: string }>(
      'LostItemReported',
      MATCHING_CONSUMER,
      (event) => this.consume(event),
    );
    this.subscriber.subscribe<FoundItemRegistered & { occurredAt: string }>(
      'FoundItemRegistered',
      MATCHING_CONSUMER,
      (event) => this.consume(event),
    );
    this.subscriber.subscribe<LostItemErased & { occurredAt: string }>(
      'LostItemErased',
      MATCHING_CONSUMER,
      (event) => this.matching.erase(event.lostReportId),
    );
  }

  async consume(event: MatchingEvent): Promise<void> {
    const run = () =>
      this.matching.handle(event, (candidates) =>
        this.suggest(event, candidates),
      );
    await (event.correlationId
      ? runWithCorrelationId(event.correlationId, run)
      : run());
  }

  private async suggest(
    event: MatchingEvent,
    candidates: ScoredCandidate[],
  ): Promise<void> {
    for (const { lostReportId, foundItemId, score } of candidates) {
      if (score.value < this.threshold) continue;
      await this.publisher.publish(
        createEvent<MatchSuggested>({
          type: 'MatchSuggested',
          lostReportId,
          foundItemId,
          score,
          correlationId: event.correlationId,
        }),
      );
      this.logger.log(
        `Sugestão ${lostReportId} / ${foundItemId}: ${score.value.toFixed(2)} (${score.origin})`,
      );
    }
  }
}
