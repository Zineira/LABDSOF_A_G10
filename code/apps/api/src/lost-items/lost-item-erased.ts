import type { DomainEvent } from '../events/event.js';

/**
 * Publicado quando o dono apaga os seus dados (US-04), para o worker apagar a cópia da
 * perda. Segue code/contracts/events/LostItemErased.v1.schema.json. Só leva o ID.
 */
export type LostItemErased = DomainEvent<'LostItemErased'> & {
  lostReportId: string;
};
