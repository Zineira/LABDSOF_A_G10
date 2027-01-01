import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AbuseBlocks } from '../abuse/abuse-blocks.js';
import { AbuseLimits } from '../abuse/abuse-limits.js';
import type { AuthUser } from '../auth/session-token.js';
import { createEvent } from '../events/event.js';
import { OutboxService } from '../events/outbox.service.js';
import { FoundItemsService } from '../found-items/found-items.service.js';
import { type DeskConfirmation, Prisma } from '../generated/prisma/client.js';
import { LostItemsService } from '../lost-items/lost-items.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ANONYMIZED } from '../privacy/anonymized.js';
import type { ClaimDecided } from './claim-decided.js';
import { type CaseRef, readDecision } from './desk-decision.js';
import { lockedUntil } from './desk-lock.js';
import type { CreateDeskConfirmationDto } from './dto/create-desk-confirmation.dto.js';
import { LostReportResolver } from './lost-report-resolver.js';
import { ValidatedSuggestions } from './validated-suggestions.js';

/** A decisão registada, como a api a devolve ao vigilante. */
export type DeskConfirmationView = {
  id: string;
  foundItemId: string;
  lostReportId: string | null;
  suggestionId: string | null;
  caseCode: string | null;
  withoutNotice: boolean;
  status: DeskConfirmation['status'];
  rejectionReason: string | null;
  identityCheck: DeskConfirmation['identityCheck'];
  createdAt: Date;
  /** Quando o objeto foi entregue (US-24). */
  handedOverAt: Date | null;
};

/**
 * A posse aprovada de um objeto, à espera da entrega, como a página do caso a mostra
 * (US-24): de que caso é e como se confirmou a identidade.
 */
export type DeskApproval = {
  id: string;
  caseCode: string | null;
  withoutNotice: boolean;
  identityCheck: DeskConfirmation['identityCheck'];
  createdAt: Date;
};

/** O objeto, a perda e a sugestão sobre os quais se decide. */
type Target = {
  foundItemId: string;
  lostReportId: string | null;
  suggestionId: string | null;
  caseCode: string | null;
  withoutNotice: boolean;
};

/**
 * A decisão do vigilante sobre a posse, no balcão (US-21, balcao.md).
 *
 * - Só se decide sobre um objeto em custódia. Aprovar passa-o a «Em confirmação», à
 *   espera da entrega (US-24); rejeitar deixa-o como está.
 * - Um objeto só tem uma confirmação aprovada (regra 13). Dois pedidos ao mesmo tempo:
 *   o controlo de concorrência do objeto deixa passar um, e o índice único parcial da
 *   tabela apanha o que escapar. O outro recebe 409.
 * - A decisão, a mudança do objeto e o `ClaimDecided` gravam-se na mesma transação.
 * - Depois de várias posses rejeitadas à mesma pessoa, não se decide mais nenhuma
 *   durante algum tempo (US-23). Só se sabe quem é a pessoa quando há uma perda.
 * - A entrega (US-24) só se regista depois de a posse ser aprovada.
 */
@Injectable()
export class DeskConfirmationsService {
  private readonly logger = new Logger(DeskConfirmationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly suggestions: ValidatedSuggestions,
    private readonly lostItems: LostItemsService,
    private readonly foundItems: FoundItemsService,
    private readonly lostReports: LostReportResolver,
    private readonly limits: AbuseLimits,
    private readonly blocks: AbuseBlocks,
  ) {}

  async decide(
    dto: CreateDeskConfirmationDto,
    guard: AuthUser,
  ): Promise<DeskConfirmationView> {
    const { caseRef, decision } = readDecision(dto);
    const target = await this.target(caseRef);
    await this.checkLock(target.lostReportId);

    let confirmation: DeskConfirmation;
    try {
      confirmation = await this.prisma.$transaction(async (tx) => {
        const item = await this.foundItems.findForGuard(target.foundItemId, tx);
        if (item.status !== 'IN_CUSTODY') {
          throw new ConflictException(
            `O objeto está em ${item.status}: só se decide a posse de um objeto em custódia`,
          );
        }
        if (decision.result === 'APPROVED') {
          await this.foundItems.changeStatus(tx, item.id, {
            from: ['IN_CUSTODY'],
            to: 'IN_CONFIRMATION',
            version: item.version,
          });
        }
        const created = await tx.deskConfirmation.create({
          data: {
            ...target,
            guardId: guard.id,
            status: decision.result,
            identityCheck: decision.identityCheck,
            rejectionReason:
              decision.result === 'REJECTED' ? decision.rejectionReason : null,
          },
        });
        await this.outbox.add(
          tx,
          createEvent<ClaimDecided>({
            type: 'ClaimDecided',
            deskConfirmationId: created.id,
            foundItemId: created.foundItemId,
            lostReportId: created.lostReportId,
            suggestionId: created.suggestionId,
            caseCode: created.caseCode,
            withoutNotice: created.withoutNotice,
            status: created.status,
          }),
        );
        return created;
      });
    } catch (error) {
      if (isSecondApproval(error)) {
        throw new ConflictException('Este objeto já tem a posse aprovada');
      }
      throw error;
    }

    // Só IDs no log: o motivo pode ter dados pessoais (NFR-02). É o registo provisório
    // das decisões até à auditoria (US-03, Sprint C).
    this.logger.log(
      `Posse ${confirmation.status} no balcão pelo vigilante ${guard.id}: confirmação ${confirmation.id}, objeto ${confirmation.foundItemId}`,
    );
    return toView(confirmation);
  }

  /**
   * Regista a entrega (US-24, balcao.md). Numa só transação, chamando os serviços das
   * fatias donas, sem escrever nas tabelas delas:
   *
   * - a confirmação passa de «Aprovada» a «Entregue», com quem entregou e quando;
   * - o objeto (F2) passa de «Em confirmação» a «Entregue»;
   * - as sugestões do objeto (F4) fecham: a do caso fica confirmada e as outras obsoletas;
   * - a perda, se houver (F1), fica resolvida;
   * - o `ClaimDecided` vai para o outbox.
   *
   * Se algum passo falhar, nada muda. A pessoa a quem se entrega é a da posse aprovada:
   * o dono da perda ligada ou, sem perda, a identidade confirmada (doc 04).
   */
  async handOver(id: string, guard: AuthUser): Promise<DeskConfirmationView> {
    const confirmation = await this.prisma.$transaction(async (tx) => {
      const approved = await tx.deskConfirmation.findUnique({ where: { id } });
      if (!approved) {
        throw new NotFoundException(`Confirmação ${id} não encontrada`);
      }
      // Só muda se ainda estiver aprovada: de duas entregas ao mesmo tempo, a segunda
      // espera pela primeira e já não encontra a linha aprovada.
      const { count } = await tx.deskConfirmation.updateMany({
        where: { id, status: 'APPROVED' },
        data: {
          status: 'HANDED_OVER',
          handedOverById: guard.id,
          handedOverAt: new Date(),
        },
      });
      if (count === 0) {
        throw new ConflictException(
          'Só se regista a entrega de uma posse aprovada e ainda por entregar',
        );
      }

      const item = await this.foundItems.findForGuard(approved.foundItemId, tx);
      await this.foundItems.changeStatus(tx, item.id, {
        from: ['IN_CONFIRMATION'],
        to: 'HANDED_OVER',
        version: item.version,
      });
      await this.suggestions.closeOnHandover(tx, {
        foundItemId: approved.foundItemId,
        suggestionId: approved.suggestionId,
      });
      if (approved.lostReportId) {
        await this.lostReports.resolve(tx, approved.lostReportId);
      }

      const handedOver = await tx.deskConfirmation.findUniqueOrThrow({
        where: { id },
      });
      await this.outbox.add(
        tx,
        createEvent<ClaimDecided>({
          type: 'ClaimDecided',
          deskConfirmationId: handedOver.id,
          foundItemId: handedOver.foundItemId,
          lostReportId: handedOver.lostReportId,
          suggestionId: handedOver.suggestionId,
          caseCode: handedOver.caseCode,
          withoutNotice: handedOver.withoutNotice,
          status: handedOver.status,
        }),
      );
      return handedOver;
    });

    this.logger.log(
      `Entrega registada no balcão pelo vigilante ${guard.id}: confirmação ${confirmation.id}, objeto ${confirmation.foundItemId}`,
    );
    return toView(confirmation);
  }

  /** Se a perda tem uma posse aprovada, à espera da entrega (US-07). */
  async hasApprovalFor(
    tx: Prisma.TransactionClient,
    lostReportId: string,
  ): Promise<boolean> {
    const count = await tx.deskConfirmation.count({
      where: { lostReportId, status: 'APPROVED' },
    });
    return count > 0;
  }

  /** Destas perdas, as que têm a posse aprovada e o objeto por entregar (US-04). */
  async awaitingHandover(
    lostReportIds: string[],
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<string[]> {
    const rows = await tx.deskConfirmation.findMany({
      where: { lostReportId: { in: lostReportIds }, status: 'APPROVED' },
      select: { lostReportId: true },
    });
    return rows.flatMap((row) => row.lostReportId ?? []);
  }

  /**
   * O dono apagou estas perdas (US-04): sai o código do caso e o motivo da rejeição, que
   * pode falar da pessoa. A decisão, as datas e o vigilante ficam.
   */
  async forgetReports(
    tx: Prisma.TransactionClient,
    lostReportIds: string[],
  ): Promise<void> {
    const ofReports = { lostReportId: { in: lostReportIds } };
    await tx.deskConfirmation.updateMany({
      where: ofReports,
      data: { caseCode: null },
    });
    await tx.deskConfirmation.updateMany({
      where: { ...ofReports, rejectionReason: { not: null } },
      data: { rejectionReason: ANONYMIZED },
    });
  }

  /** A posse aprovada do objeto, à espera da entrega, ou `null` se não houver (US-24). */
  async approvalOf(foundItemId: string): Promise<DeskApproval | null> {
    const row = await this.prisma.deskConfirmation.findFirst({
      where: { foundItemId, status: 'APPROVED' },
    });
    return row
      ? {
          id: row.id,
          caseCode: row.caseCode,
          withoutNotice: row.withoutNotice,
          identityCheck: row.identityCheck,
          createdAt: row.createdAt,
        }
      : null;
  }

  /**
   * Recusa a decisão se o dono da perda estiver bloqueado por posses rejeitadas (US-23,
   * T-01). Conta as rejeições de todas as perdas dessa pessoa.
   */
  private async checkLock(lostReportId: string | null): Promise<void> {
    const { deskRejections: limit, deskLockHours: hours } = this.limits;
    if (!lostReportId || limit === 0 || hours === 0) return;
    const owner = await this.lostItems.reportsOfOwner(lostReportId);
    if (!owner) return;

    const now = new Date();
    const rejections = await this.prisma.deskConfirmation.findMany({
      where: {
        lostReportId: { in: owner.reportIds },
        status: 'REJECTED',
        // A janela e o bloqueio duram o mesmo: antes disto, nenhuma conta.
        createdAt: { gt: new Date(now.getTime() - 2 * hours * 60 * 60_000) },
      },
      select: { createdAt: true },
    });
    const until = lockedUntil(
      rejections.map((row) => row.createdAt),
      { limit, hours },
      now,
    );
    if (until) {
      this.blocks.record('desk_rejections', owner.ownerId);
      throw new ConflictException(
        `Esta pessoa tem ${limit} ou mais posses rejeitadas em ${hours} horas. Só se volta a decidir a partir de ${LISBON.format(until)}.`,
      );
    }
  }

  private async target(caseRef: CaseRef): Promise<Target> {
    if (!caseRef.withoutNotice) {
      const suggestion = await this.suggestions.findByCaseCode(
        caseRef.caseCode,
      );
      if (!suggestion) {
        throw new NotFoundException('Não há nenhum caso com esse código');
      }
      return {
        foundItemId: suggestion.foundItemId,
        lostReportId: suggestion.lostReportId,
        suggestionId: suggestion.suggestionId,
        caseCode: suggestion.caseCode,
        withoutNotice: false,
      };
    }
    // Sem aviso, a perda é opcional; se vier, tem de existir.
    if (caseRef.lostReportId)
      await this.lostItems.findOne(caseRef.lostReportId);
    return {
      foundItemId: caseRef.foundItemId,
      lostReportId: caseRef.lostReportId,
      suggestionId: null,
      caseCode: null,
      withoutNotice: true,
    };
  }
}

/** A hora do balcão, para a mensagem ao vigilante. */
const LISBON = new Intl.DateTimeFormat('pt-PT', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Europe/Lisbon',
});

function toView(row: DeskConfirmation): DeskConfirmationView {
  return {
    id: row.id,
    foundItemId: row.foundItemId,
    lostReportId: row.lostReportId,
    suggestionId: row.suggestionId,
    caseCode: row.caseCode,
    withoutNotice: row.withoutNotice,
    status: row.status,
    rejectionReason: row.rejectionReason,
    identityCheck: row.identityCheck,
    createdAt: row.createdAt,
    handedOverAt: row.handedOverAt,
  };
}

/** O índice único parcial da migração: o objeto já tem uma confirmação aprovada. */
function isSecondApproval(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
