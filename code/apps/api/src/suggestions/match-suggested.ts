import type { DomainEvent } from '../events/event.js';

/**
 * Publicado pelo worker para cada par acima do limiar (US-12.2), segundo o contrato
 * `MatchSuggested.v1` (EN-07). Não avisa ninguém: só entra na fila do vigilante.
 */
export type MatchSuggested = DomainEvent<'MatchSuggested'> & {
  lostReportId: string;
  foundItemId: string;
  score: {
    value: number;
    origin: 'AI' | 'RULES';
    version: string;
    explanation: string;
  };
};
