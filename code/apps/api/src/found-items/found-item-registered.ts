import type { DomainEvent } from '../events/event.js';

/**
 * Publicado quando o vigilante regista um objeto (US-08.1). Consumido pela
 * correspondência no worker (apps/worker/src/matching/events.ts).
 * Só campos públicos: nunca os detalhes privados, as fotos, quem registou ou quem
 * entregou (US-15, NFR-02).
 */
export type FoundItemRegistered = DomainEvent<'FoundItemRegistered'> & {
  foundItemId: string;
  /** ID da categoria, por exemplo "chaves". */
  category?: string;
  description: string;
  foundLocation?: string;
  /** Quando foi encontrado (ISO 8601). */
  foundAt: string;
};
