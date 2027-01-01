import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isCandidate } from './candidates.js';
import { MatchingEvent } from './events.js';
import {
  Candidate,
  PROJECTION_STORE,
  ProjectionEntry,
  type ProjectionStore,
  sameEntry,
  toEntry,
} from './projection.js';
import { MATCH_SCORER, type MatchScorer, Score } from './scoring.js';

export type ScoredCandidate = Candidate & { score: Score };

/**
 * Recebe as perdas e os objetos novos, atualiza a projeção, escolhe os pares
 * (US-12.1) e pontua-os (US-13). É a única porta de entrada do módulo: o
 * consumidor do broker (EN-04) chama `handle` para cada evento.
 */
@Injectable()
export class MatchingService {
  private readonly logger = new Logger(MatchingService.name);
  private readonly windowDays: number;

  constructor(
    @Inject(PROJECTION_STORE) private readonly store: ProjectionStore,
    @Inject(MATCH_SCORER) private readonly scorer: MatchScorer,
    config: ConfigService,
  ) {
    this.windowDays = Number(config.get('MATCH_WINDOW_DAYS', 14));
  }

  /**
   * Devolve os candidatos novos, já pontuados. O mesmo evento duas vezes não cria nada (idempotente).
   *
   * `onScored` corre antes de o evento ficar marcado como tratado: é aí que o consumidor
   * publica as sugestões. Se falhar, nada fica gravado e o evento repetido volta a dar os
   * mesmos candidatos, para nenhuma sugestão se perder entre o worker e o broker.
   */
  async handle(
    event: MatchingEvent,
    onScored?: (candidates: ScoredCandidate[]) => Promise<void>,
  ): Promise<ScoredCandidate[]> {
    if (await this.store.hasProcessed(event.eventId)) {
      this.logger.log(`Evento repetido ignorado: ${event.eventId}`);
      return [];
    }

    const entry = toEntry(event);
    if (entry.side === 'lost') {
      if (await this.store.wasErased(entry.id)) {
        this.logger.log(`Perda ${entry.id} ignorada: o dono apagou-a`);
        return [];
      }
      const previous = await this.store.find('lost', entry.id);
      // Perda editada (US-07): os pares já pontuados, mesmo os que ficaram abaixo do
      // limiar, voltam a ser avaliados. A api não repete a sugestão.
      if (previous && !sameEntry(previous, entry)) {
        await this.store.forgetCandidates(entry.id);
      }
    }
    await this.store.upsert(entry);

    const others = await this.store.listSide(
      entry.side === 'lost' ? 'found' : 'lost',
    );
    const pairs = new Map<string, [ProjectionEntry, ProjectionEntry]>();
    for (const other of others) {
      const [lost, found] =
        entry.side === 'lost' ? [entry, other] : [other, entry];
      if (isCandidate(lost, found, this.windowDays)) {
        pairs.set(`${lost.id}:${found.id}`, [lost, found]);
      }
    }

    const fresh = await this.store.filterNew(
      [...pairs.values()].map(([lost, found]) => ({
        lostReportId: lost.id,
        foundItemId: found.id,
      })),
    );
    const scored = await Promise.all(
      fresh.map(async (candidate) => {
        const [lost, found] = pairs.get(
          `${candidate.lostReportId}:${candidate.foundItemId}`,
        )!;
        return { ...candidate, score: await this.scorer.score(lost, found) };
      }),
    );
    if (onScored) await onScored(scored);
    await this.store.addCandidates(fresh);
    await this.store.markProcessed(event.eventId);
    return scored;
  }

  /** O dono apagou os seus dados (US-04). Repetir não faz mal: não há nada para apagar. */
  async erase(lostReportId: string): Promise<void> {
    await this.store.eraseReport(lostReportId);
    this.logger.log(`Cópia da perda ${lostReportId} apagada`);
  }
}
