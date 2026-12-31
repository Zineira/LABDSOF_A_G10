import { Injectable } from '@nestjs/common';
import type {
  ValidatedSuggestion,
  ValidatedSuggestions,
} from '../cases/validated-suggestions.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ANONYMIZED } from '../privacy/anonymized.js';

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

  /** Os objetos com o dono avisado depois de `since`, que ainda o esperam (US-25). */
  async itemsNoticedSince(since: Date): Promise<string[]> {
    const rows = await this.prisma.matchSuggestion.findMany({
      where: { status: 'VALIDATED', decidedAt: { gte: since } },
      select: { foundItemId: true },
    });
    return rows.map((row) => row.foundItemId);
  }

  /** As perdas com uma sugestão validada, que têm um objeto à espera no balcão (US-25). */
  async reportsWaiting(tx: Prisma.TransactionClient): Promise<string[]> {
    const rows = await tx.matchSuggestion.findMany({
      where: { status: 'VALIDATED' },
      select: { lostReportId: true },
    });
    return rows.map((row) => row.lostReportId);
  }

  /**
   * O objeto saiu da custódia sem ser entregue (US-25): as sugestões dele ficam obsoletas.
   * Devolve os códigos dos casos que estavam validados.
   */
  async closeForItem(
    tx: Prisma.TransactionClient,
    foundItemId: string,
  ): Promise<string[]> {
    const rows = await tx.matchSuggestion.updateManyAndReturn({
      where: { foundItemId, status: { in: ['PROPOSED', 'VALIDATED'] } },
      data: { status: 'OBSOLETE' },
      select: { caseCode: true },
    });
    return rows.flatMap((row) => row.caseCode ?? []);
  }

  /** As perdas expiraram (US-25): as sugestões delas ficam obsoletas. */
  async closeForReports(
    tx: Prisma.TransactionClient,
    reportIds: string[],
  ): Promise<void> {
    if (reportIds.length === 0) return;
    await tx.matchSuggestion.updateMany({
      where: {
        lostReportId: { in: reportIds },
        status: { in: ['PROPOSED', 'VALIDATED'] },
      },
      data: { status: 'OBSOLETE' },
    });
  }

  /**
   * Anonimiza as sugestões de perdas ou objetos já anonimizados (US-25): a explicação e o
   * motivo citam as descrições. Ficam a pontuação, a origem e o estado, para se saber
   * quantas se aceitaram. Devolve os IDs.
   */
  async anonymize(
    tx: Prisma.TransactionClient,
    { reportIds, itemIds }: { reportIds: string[]; itemIds: string[] },
  ): Promise<string[]> {
    if (reportIds.length + itemIds.length === 0) return [];
    const ofCase = {
      OR: [
        { lostReportId: { in: reportIds } },
        { foundItemId: { in: itemIds } },
      ],
    };
    await tx.matchSuggestion.updateMany({
      where: { ...ofCase, status: { in: ['PROPOSED', 'VALIDATED'] } },
      data: { status: 'OBSOLETE' },
    });
    await tx.matchSuggestion.updateMany({
      where: { ...ofCase, rejectionReason: { not: null } },
      data: { rejectionReason: ANONYMIZED },
    });
    const rows = await tx.matchSuggestion.updateManyAndReturn({
      where: ofCase,
      data: { explanation: ANONYMIZED, caseCode: null },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }
}
