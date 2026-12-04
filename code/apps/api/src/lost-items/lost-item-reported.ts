import type { DomainEvent } from '../events/event.js';

/**
 * Publicado quando um membro regista uma perda (US-31). Consumido pela correspondência
 * no worker (apps/worker/src/matching/events.ts). Segue
 * code/contracts/events/LostItemReported.v1.schema.json.
 * Não leva o dono: o worker nunca sabe quem perdeu (NFR-02).
 */
export type LostItemReported = DomainEvent<'LostItemReported'> & {
  lostReportId: string;
  category?: string;
  description: string;
  additionalDescription?: string;
  locations: string[];
  approximateLocation: boolean;
  lostBetween: { from: string; to: string };
};
