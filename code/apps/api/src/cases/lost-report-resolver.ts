import type { Prisma } from '../generated/prisma/client.js';

/**
 * O que a entrega precisa da F1 (US-24): a perda passa a «Resolvida» (doc 04), de
 * `POSSIBLE_MATCH` com aviso ou de `OPEN` sem aviso. Recebe a transação da entrega, como
 * o `outbox.add`: se falhar, a entrega não acontece. A F1 dá a implementação
 * (`ResolveOnHandover`, EN-21).
 */
export abstract class LostReportResolver {
  abstract resolve(
    tx: Prisma.TransactionClient,
    lostReportId: string,
  ): Promise<void>;
}
