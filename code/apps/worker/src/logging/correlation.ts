import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

// Este ficheiro é igual na api e no worker: mudar nos dois.
//
// O correlation ID segue um pedido de ponta a ponta: chega no cabeçalho
// x-correlation-id (ou é criado aqui), volta na resposta, passa da api para o
// worker e aparece em todas as linhas de log desse pedido (EN-05, NFR-06).

export const CORRELATION_HEADER = 'x-correlation-id';

// Só letras, algarismos e hífenes, para um valor vindo de fora não estragar os logs.
const VALID_ID = /^[A-Za-z0-9-]{1,64}$/;

const storage = new AsyncLocalStorage<{ correlationId: string }>();

/** O correlation ID do pedido em curso, ou undefined fora de um pedido. */
export function getCorrelationId(): string | undefined {
  return storage.getStore()?.correlationId;
}

/** Corre fn, e tudo o que ela chamar, com o correlation ID dado. */
export function runWithCorrelationId<T>(correlationId: string, fn: () => T): T {
  return storage.run({ correlationId }, fn);
}

/** Aproveita o ID recebido se for válido; senão cria um novo. */
export function resolveCorrelationId(received: unknown): string {
  return typeof received === 'string' && VALID_ID.test(received)
    ? received
    : randomUUID();
}
