import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import type { AuthUser } from '../auth/session-token.js';
import { createEvent } from '../events/event.js';
import { EventSubscriber } from '../events/event-bus.js';
import { OutboxService } from '../events/outbox.service.js';
import {
  type FoundItemForGuard,
  FoundItemsService,
} from '../found-items/found-items.service.js';
import { type LostReportStatus, Prisma } from '../generated/prisma/client.js';
import { getCorrelationId } from '../logging/correlation.js';
import { LostItemsService } from '../lost-items/lost-items.service.js';
import type { SuggestionValidated } from '../notifications/suggestion-validated.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { generateCaseCode } from './case-code.js';
import type { MatchSuggested } from './match-suggested.js';

/** Nome do consumidor: é o nome da fila no broker (`api.suggestions`). */
export const SUGGESTIONS_CONSUMER = 'suggestions';

/**
 * O que o vigilante vê de uma sugestão na triagem (US-12.2). Da perda, só a descrição,
 * o local e a hora, nunca o nome nem o email do dono (T-20). Do objeto, só os campos
 * públicos: os detalhes privados ficam para o balcão (US-20).
 */
/**
 * Uma sugestão na fila do vigilante (US-12.2). Segue o esquema `MatchSuggestion` do
 * contrato (EN-07): a perda sem a identidade do dono; o objeto como o vigilante o vê.
 */
export type SuggestionForGuard = {
  id: string;
  status: 'PROPOSED';
  score: {
    value: number;
    origin: string;
    version: string;
    explanation: string;
  };
  /** Pontuada pelas regras porque a IA falhou ou está desligada (US-13). */
  withoutAi: boolean;
  createdAt: Date;
  lostReport: {
    id: string;
    description: string;
    additionalDescription?: string;
    locations: string[];
    approximateLocation: boolean;
    lostBetween?: { from: Date; to: Date };
  };
  /** Sem os detalhes privados: servem para confirmar a posse no balcão, não aqui. */
  foundItem: Omit<FoundItemForGuard, 'privateDetails' | 'version'>;
};

/** A resposta da validação: o esquema `Validation` do contrato, mais o id e o estado. */
export type SuggestionDecision = {
  id: string;
  suggestionId: string;
  status: 'VALIDATED' | 'REJECTED';
  caseCode?: string;
};

const CODE_ATTEMPTS = 3;

/**
 * Sugestões de correspondência na api (US-12.2, US-14). Recebe o `MatchSuggested` do
 * worker, mostra a fila ao vigilante e regista a decisão. Só a validação gera o código
 * do caso e o `SuggestionValidated`, que é o que faz sair o aviso ao dono (US-17).
 */
@Injectable()
export class SuggestionsService implements OnModuleInit {
  private readonly logger = new Logger(SuggestionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly events: EventSubscriber,
    private readonly lostItems: LostItemsService,
    private readonly foundItems: FoundItemsService,
  ) {}

  onModuleInit() {
    this.events.subscribe<MatchSuggested>(
      'MatchSuggested',
      SUGGESTIONS_CONSUMER,
      (event) => this.record(event),
    );
  }

  /**
   * Guarda a sugestão. O mesmo par duas vezes não cria outra (o worker pode repetir): se
   * ainda estiver por decidir, fica com a pontuação mais recente (perda editada, US-07).
   */
  async record(event: MatchSuggested): Promise<void> {
    const { value, origin, version, explanation } = event.score ?? {};
    if (
      typeof value !== 'number' ||
      value < 0 ||
      value > 1 ||
      !['AI', 'RULES'].includes(origin) ||
      !event.lostReportId ||
      !event.foundItemId
    ) {
      // Lança: o evento vai para a dead-letter queue em vez de ficar uma linha inválida.
      throw new Error(`MatchSuggested inválido (${event.eventId})`);
    }
    // O worker guarda uma cópia das perdas: uma já fechada (cancelada, US-07, ou expirada,
    // US-25) ainda pode ser sugerida.
    const closed = await this.closedStatus(event.lostReportId);
    if (closed) {
      this.logger.log(
        `Sugestão ignorada: a perda ${event.lostReportId} já está fechada (${closed})`,
      );
      return;
    }
    const { count } = await this.prisma.matchSuggestion.createMany({
      data: [
        {
          lostReportId: event.lostReportId,
          foundItemId: event.foundItemId,
          scoreValue: value,
          scoreOrigin: origin,
          scoreVersion: version,
          explanation,
        },
      ],
      skipDuplicates: true,
    });
    if (count) {
      this.logger.log(
        `Sugestão ${event.lostReportId} / ${event.foundItemId} na fila (${origin})`,
      );
      return;
    }
    await this.prisma.matchSuggestion.updateMany({
      where: {
        lostReportId: event.lostReportId,
        foundItemId: event.foundItemId,
        status: 'PROPOSED',
      },
      data: {
        scoreValue: value,
        scoreOrigin: origin,
        scoreVersion: version,
        explanation,
      },
    });
  }

  /** A fila do vigilante: as sugestões por decidir, as mais prováveis primeiro. */
  async queue(): Promise<SuggestionForGuard[]> {
    const rows = await this.prisma.matchSuggestion.findMany({
      where: { status: 'PROPOSED' },
      orderBy: [{ scoreValue: 'desc' }, { createdAt: 'asc' }],
      take: 100,
    });
    const views = await Promise.all(
      rows.map(async (row) => {
        const [lost, found] = await Promise.all([
          this.lostItems.findOne(row.lostReportId).catch(() => null),
          this.foundItems.findForGuard(row.foundItemId).catch(() => null),
        ]);
        // Perda apagada ou fechada, ou objeto fora da custódia: não há nada a decidir.
        if (!lost || isClosed(lost.status)) return null;
        if (!found || found.status !== 'IN_CUSTODY') return null;
        return {
          id: row.id,
          status: 'PROPOSED',
          score: {
            value: row.scoreValue,
            origin: row.scoreOrigin,
            version: row.scoreVersion,
            explanation: row.explanation,
          },
          withoutAi: row.scoreOrigin === 'RULES',
          createdAt: row.createdAt,
          lostReport: {
            id: lost.id,
            description: lost.description,
            ...(lost.details && { additionalDescription: lost.details }),
            locations: lost.locations,
            approximateLocation: lost.approximateLocation,
            ...(lost.lostBetween && { lostBetween: lost.lostBetween }),
          },
          foundItem: {
            id: found.id,
            custodyCode: found.custodyCode,
            status: found.status,
            category: found.category,
            description: found.description,
            location: found.location,
            foundAt: found.foundAt,
            dropOffPoint: found.dropOffPoint,
            createdAt: found.createdAt,
          },
        } satisfies SuggestionForGuard;
      }),
    );
    return views.filter((view) => view !== null);
  }

  /**
   * O vigilante valida a sugestão (US-14): gera o código do caso e publica
   * `SuggestionValidated` na mesma transação (outbox). Só um dono é avisado por objeto.
   */
  async validate(id: string, guard: AuthUser): Promise<SuggestionDecision> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const suggestion = await this.proposed(tx, id);
          const closed = await this.closedStatus(suggestion.lostReportId);
          if (closed)
            throw new ConflictException(
              closed === 'CANCELLED'
                ? 'O dono cancelou esta perda'
                : 'Esta perda já está fechada',
            );
          const already = await tx.matchSuggestion.findFirst({
            where: { foundItemId: suggestion.foundItemId, status: 'VALIDATED' },
            select: { id: true },
          });
          if (already) throw new ConflictException(ALREADY_VALIDATED);
          const item = await this.foundItems.findForGuard(
            suggestion.foundItemId,
            tx,
          );
          const caseCode = generateCaseCode();
          await this.decide(tx, id, {
            status: 'VALIDATED',
            caseCode,
            decidedById: guard.id,
            decidedAt: new Date(),
          });
          await this.outbox.add(
            tx,
            createEvent<SuggestionValidated>({
              type: 'SuggestionValidated',
              correlationId: getCorrelationId(),
              suggestionId: id,
              lostReportId: suggestion.lostReportId,
              foundItemId: suggestion.foundItemId,
              caseCode,
              dropOffPoint: {
                name: item.dropOffPoint.name,
                openingHours: item.dropOffPoint.openingHours,
              },
            }),
          );
          this.logger.log(`Sugestão ${id} validada: caso ${caseCode}`);
          return {
            id,
            suggestionId: id,
            status: 'VALIDATED',
            caseCode,
          } as const;
        });
      } catch (error) {
        if (isCaseCodeClash(error) && attempt < CODE_ATTEMPTS) continue;
        // Outro vigilante validou outra sugestão do mesmo objeto ao mesmo tempo.
        if (isUniqueClash(error, 'one_validated_per_item'))
          throw new ConflictException(ALREADY_VALIDATED);
        throw error;
      }
    }
  }

  /** "Não corresponde" (US-14): ninguém é avisado, e a rejeição fica para o EV-02. */
  async reject(
    id: string,
    guard: AuthUser,
    reason: string,
  ): Promise<SuggestionDecision> {
    return this.prisma.$transaction(async (tx) => {
      await this.proposed(tx, id);
      await this.decide(tx, id, {
        status: 'REJECTED',
        rejectionReason: reason.trim(),
        decidedById: guard.id,
        decidedAt: new Date(),
      });
      this.logger.log(`Sugestão ${id} rejeitada`);
      return { id, suggestionId: id, status: 'REJECTED' } as const;
    });
  }

  /**
   * A perda foi cancelada (US-07): as sugestões por decidir ou validadas ficam
   * obsoletas, o código do caso deixa de abrir e o objeto fica livre para outra pessoa.
   */
  async closeOnCancel(
    tx: Prisma.TransactionClient,
    lostReportId: string,
  ): Promise<void> {
    await tx.matchSuggestion.updateMany({
      where: { lostReportId, status: { in: ['PROPOSED', 'VALIDATED'] } },
      data: { status: 'OBSOLETE' },
    });
  }

  /** O estado da perda, se já estiver fechada: não se sugere nem se valida nada para ela. */
  private async closedStatus(
    lostReportId: string,
  ): Promise<LostReportStatus | null> {
    const lost = await this.lostItems
      .findOne(lostReportId)
      .catch((error: unknown) => {
        if (error instanceof NotFoundException) return null;
        throw error;
      });
    return lost && isClosed(lost.status) ? lost.status : null;
  }

  private async proposed(tx: Prisma.TransactionClient, id: string) {
    const suggestion = await tx.matchSuggestion.findUnique({ where: { id } });
    if (!suggestion)
      throw new NotFoundException(`Sugestão ${id} não encontrada`);
    if (suggestion.status !== 'PROPOSED')
      throw new ConflictException(
        `A sugestão já foi decidida (${suggestion.status})`,
      );
    return suggestion;
  }

  /** Muda o estado só se ainda estiver por decidir: dois vigilantes ao mesmo tempo dão 409 a um deles. */
  private async decide(
    tx: Prisma.TransactionClient,
    id: string,
    data: Prisma.MatchSuggestionUpdateManyMutationInput,
  ) {
    const { count } = await tx.matchSuggestion.updateMany({
      where: { id, status: 'PROPOSED' },
      data,
    });
    if (count === 0)
      throw new ConflictException('A sugestão foi decidida por outro pedido');
  }
}

function isClosed(status: LostReportStatus): boolean {
  return status !== 'OPEN' && status !== 'POSSIBLE_MATCH';
}

const ALREADY_VALIDATED =
  'Este objeto já tem uma sugestão validada: só se avisa uma pessoa por objeto';

function isCaseCodeClash(error: unknown): boolean {
  return isUniqueClash(error, 'case_code');
}

/** Violação de um índice único; `hint` é parte do nome do índice ou da coluna. */
function isUniqueClash(error: unknown, hint: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002' &&
    JSON.stringify(error.meta ?? {}).includes(hint)
  );
}
