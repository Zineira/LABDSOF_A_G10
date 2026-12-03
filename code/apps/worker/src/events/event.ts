import { randomUUID } from 'node:crypto';
import { getCorrelationId } from '../logging/correlation.js';

// Envelope comum a todos os eventos (ADR-005). Os campos de cada evento são
// definidos pela fatia que o publica; aqui fica só o que todos partilham.
// Os eventos levam só IDs e campos públicos, nunca dados pessoais (T-13, NFR-02).
// Este ficheiro é igual na api e no worker: mudar nos dois.

export type DomainEvent<T extends string = string> = {
  /** Nome do evento, por exemplo "LostItemReported". */
  type: T;
  /** Único por evento: é o que os consumidores usam para ignorar repetidos. */
  eventId: string;
  /** Quando aconteceu (ISO 8601). */
  occurredAt: string;
  /** Segue o pedido entre api, broker e worker (EN-05). */
  correlationId?: string;
};

/**
 * Cria um evento com `eventId` e `occurredAt` preenchidos. O `correlationId`,
 * se não vier nos campos, é o do pedido ou do evento que se está a tratar.
 */
export function createEvent<E extends DomainEvent>(
  fields: Omit<E, 'eventId' | 'occurredAt'>,
): E {
  const correlationId = fields.correlationId ?? getCorrelationId();
  return {
    ...fields,
    ...(correlationId && { correlationId }),
    eventId: randomUUID(),
    occurredAt: new Date().toISOString(),
  } as E;
}
