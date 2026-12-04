import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';

/** Uma sugestão que o vigilante validou, com o código do caso que vai no aviso (US-14). */
export type ValidatedSuggestion = {
  suggestionId: string;
  caseCode: string;
  lostReportId: string;
  foundItemId: string;
};

/**
 * O que o balcão precisa das sugestões (F4, balcao.md): encontrar a sugestão validada
 * pelo código do caso (US-20) e fechá-las na entrega (US-24). As sugestões são da F4
 * (US-14, #44): quando existirem, a F4 dá a implementação e o módulo dos casos passa a
 * usá-la em vez da provisória.
 */
export abstract class ValidatedSuggestions {
  /** `null` se não houver nenhuma sugestão validada com esse código. */
  abstract findByCaseCode(
    caseCode: string,
  ): Promise<ValidatedSuggestion | null>;

  /**
   * Na entrega (US-24, regra 13): a sugestão do caso passa a `CONFIRMED` e as outras do
   * mesmo objeto a `OBSOLETE`. Sem aviso não há sugestão do caso, e ficam todas
   * obsoletas. Recebe a transação da entrega, como o `outbox.add`: se falhar, a entrega
   * não acontece.
   */
  abstract closeOnHandover(
    tx: Prisma.TransactionClient,
    handover: { foundItemId: string; suggestionId: string | null },
  ): Promise<void>;
}

/**
 * Provisória, até à US-14 (F4): ainda não há sugestões validadas, por isso nenhum
 * código existe e não há sugestões para fechar. Os testes trocam-na por uma com dados
 * (regra 3 das fatias).
 */
@Injectable()
export class NoValidatedSuggestions implements ValidatedSuggestions {
  findByCaseCode(): Promise<ValidatedSuggestion | null> {
    return Promise.resolve(null);
  }

  closeOnHandover(): Promise<void> {
    return Promise.resolve();
  }
}
