import { Injectable } from '@nestjs/common';
import type {
  ValidatedSuggestion,
  ValidatedSuggestions,
} from '../cases/validated-suggestions.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * As sugestões validadas da F4 para o balcão (F3, balcao.md): o módulo dos casos usa
 * esta implementação do `ValidatedSuggestions` em vez da provisória.
 */
@Injectable()
export class SuggestionsForDesk implements ValidatedSuggestions {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * O caso com aviso (US-20). O vigilante escreve o código que a pessoa lhe mostra ou
   * diz, por isso aceita minúsculas e espaços à volta. Depois da entrega o caso continua
   * a abrir-se pelo código, já com o objeto entregue.
   */
  async findByCaseCode(caseCode: string): Promise<ValidatedSuggestion | null> {
    const row = await this.prisma.matchSuggestion.findFirst({
      where: {
        caseCode: caseCode.trim().toUpperCase(),
        status: { in: ['VALIDATED', 'CONFIRMED'] },
      },
      select: {
        id: true,
        caseCode: true,
        lostReportId: true,
        foundItemId: true,
      },
    });
    if (!row?.caseCode) return null;
    return {
      suggestionId: row.id,
      caseCode: row.caseCode,
      lostReportId: row.lostReportId,
      foundItemId: row.foundItemId,
    };
  }

  /**
   * Na entrega (US-24, regra 13 do doc 04), na transação da entrega: a sugestão do caso
   * passa a `CONFIRMED`, e as outras do objeto e da perda do caso, por decidir ou
   * validadas, a `OBSOLETE`. O objeto foi entregue e a perda ficou resolvida, por isso
   * nenhuma delas pode gerar outro aviso. Sem aviso não há sugestão do caso nem perda, e
   * ficam obsoletas as do objeto. As rejeitadas ficam como estão, para a avaliação da IA
   * (EV-02).
   */
  async closeOnHandover(
    tx: Prisma.TransactionClient,
    {
      foundItemId,
      suggestionId,
    }: { foundItemId: string; suggestionId: string | null },
  ): Promise<void> {
    let lostReportId: string | undefined;
    if (suggestionId) {
      const own = await tx.matchSuggestion.findUnique({
        where: { id: suggestionId },
        select: { lostReportId: true },
      });
      lostReportId = own?.lostReportId;
      await tx.matchSuggestion.updateMany({
        where: { id: suggestionId, status: 'VALIDATED' },
        data: { status: 'CONFIRMED' },
      });
    }
    await tx.matchSuggestion.updateMany({
      where: {
        status: { in: ['PROPOSED', 'VALIDATED'] },
        ...(lostReportId
          ? { OR: [{ foundItemId }, { lostReportId }] }
          : { foundItemId }),
        ...(suggestionId && { id: { not: suggestionId } }),
      },
      data: { status: 'OBSOLETE' },
    });
  }
}
