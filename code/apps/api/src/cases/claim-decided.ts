import type { DomainEvent } from '../events/event.js';

/**
 * Publicado pela F3 quando o vigilante decide a posse no balcão (US-21) e, mais tarde,
 * quando regista a entrega (US-24). Consumidores (doc 05): a api, para as notificações
 * e a auditoria, e o worker.
 *
 * Só identificadores (T-13, NFR-02): nem o motivo da rejeição, nem como se confirmou a
 * identidade, nem quem decidiu. Os nomes dos campos são os do `SuggestionValidated`.
 */
export type ClaimDecided = DomainEvent<'ClaimDecided'> & {
  deskConfirmationId: string;
  foundItemId: string;
  /** `null` sem aviso, se a pessoa não tiver registo de perda. */
  lostReportId: string | null;
  /** `null` sem aviso. */
  suggestionId: string | null;
  /** `null` sem aviso. */
  caseCode: string | null;
  withoutNotice: boolean;
  status: 'APPROVED' | 'REJECTED' | 'HANDED_OVER';
};
