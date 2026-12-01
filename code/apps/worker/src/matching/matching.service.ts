import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isCandidate } from './candidates.js';
import { MatchingEvent } from './events.js';
import {
  Candidate,
  PROJECTION_STORE,
  type ProjectionStore,
  toEntry,
} from './projection.js';

/**
 * Recebe as perdas e os objetos novos, atualiza a projeção e escolhe os pares a
 * pontuar (US-12.1). É a única porta de entrada do módulo: o consumidor do
 * broker (EN-04) chama `handle` para cada evento.
 */
@Injectable()
export class MatchingService {
  private readonly logger = new Logger(MatchingService.name);
  private readonly windowDays: number;

  constructor(
    @Inject(PROJECTION_STORE) private readonly store: ProjectionStore,
    config: ConfigService,
  ) {
    this.windowDays = Number(config.get('MATCH_WINDOW_DAYS', 14));
  }

  /** Devolve os candidatos novos. O mesmo evento duas vezes não cria nada (idempotente). */
  async handle(event: MatchingEvent): Promise<Candidate[]> {
    if (await this.store.hasProcessed(event.eventId)) {
      this.logger.log(`Evento repetido ignorado: ${event.eventId}`);
      return [];
    }

    const entry = toEntry(event);
    await this.store.upsert(entry);

    const others = await this.store.listSide(
      entry.side === 'lost' ? 'found' : 'lost',
    );
    const pairs = others
      .filter((other) =>
        entry.side === 'lost'
          ? isCandidate(entry, other, this.windowDays)
          : isCandidate(other, entry, this.windowDays),
      )
      .map((other) =>
        entry.side === 'lost'
          ? { lostReportId: entry.id, foundItemId: other.id }
          : { lostReportId: other.id, foundItemId: entry.id },
      );

    const created = await this.store.addCandidates(pairs);
    await this.store.markProcessed(event.eventId);
    return created;
  }
}
