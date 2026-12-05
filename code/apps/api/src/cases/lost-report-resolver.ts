import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';

/**
 * O que a entrega precisa da F1 (US-24): a perda passa a «Resolvida» (doc 04), de
 * `POSSIBLE_MATCH` com aviso ou de `OPEN` sem aviso. Recebe a transação da entrega, como
 * o `outbox.add`: se falhar, a entrega não acontece. Quando a perda tiver estado, a F1
 * dá a implementação e o módulo dos casos passa a usá-la em vez da provisória.
 */
export abstract class LostReportResolver {
  abstract resolve(
    tx: Prisma.TransactionClient,
    lostReportId: string,
  ): Promise<void>;
}

/**
 * Provisória: a tabela da F1 ainda não tem estado (balcao.md, ponto em aberto 6), por
 * isso não há nada para mudar.
 */
@Injectable()
export class NoLostReportResolver implements LostReportResolver {
  resolve(): Promise<void> {
    return Promise.resolve();
  }
}
