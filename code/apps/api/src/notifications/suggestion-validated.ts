import type { DomainEvent } from '../events/event.js';

/**
 * Publicado pela F4 quando o vigilante valida uma sugestão (US-14).
 *
 * PROPOSTA da F5: o contrato é da F4, que ainda não o publicou. Estes são os campos
 * de que o aviso precisa; se a F4 os mudar, muda-se aqui e no teste.
 * Só IDs e campos públicos (T-13): o email de quem perdeu procura-se pelo `lostReportId`.
 */
export type SuggestionValidated = DomainEvent<'SuggestionValidated'> & {
  suggestionId: string;
  lostReportId: string;
  foundItemId: string;
  /** Gerado na validação; a pessoa mostra-o no balcão (US-20). */
  caseCode: string;
  /** Onde o objeto está em custódia e quando se pode lá ir. */
  dropOffPoint: { name: string; openingHours: string };
};
