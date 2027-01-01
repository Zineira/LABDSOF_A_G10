import {
  ConflictException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { Counter, Gauge } from 'prom-client';
import { FoundItemsService } from '../found-items/found-items.service.js';
import { LostItemsService } from '../lost-items/lost-items.service.js';
import { metrics } from '../metrics/metrics.js';
import { NotificationCenterService } from '../notifications/notification-center.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ANONYMIZED } from '../privacy/anonymized.js';
import { SuggestionsForDesk } from '../suggestions/desk-adapters.js';
import { daysBefore, RetentionPolicy } from './retention-policy.js';

const records = new Counter({
  name: 'retention_records_total',
  help: 'Registos tratados pela tarefa de retenção, por ação',
  labelNames: ['action'] as const,
  registers: [metrics],
});

const lastSuccess = new Gauge({
  name: 'retention_last_success_timestamp_seconds',
  help: 'Quando a tarefa de retenção acabou sem erros pela última vez',
  registers: [metrics],
});

/** Quantos registos se trataram numa passagem. */
export type RetentionResult = {
  donated: number;
  discarded: number;
  expired: number;
  anonymizedReports: number;
  anonymizedItems: number;
  anonymizedConfirmations: number;
};

/**
 * A tarefa de retenção (US-25, doc 12). Corre ao arrancar e depois de algumas em algumas
 * horas, porque o servidor da demo se desliga à noite.
 *
 * - Um objeto que ninguém reclamou fica para doação ou descarte, sem os detalhes privados.
 * - Uma perda sem correspondência expira.
 * - Um caso fechado é anonimizado. Ficam os estados, as datas e as categorias, para as
 *   estatísticas.
 *
 * Cada tabela muda-se pelo serviço da fatia dona. Pode correr as vezes que for preciso: o
 * que já foi tratado não volta a ser. Se falhar a meio, a passagem seguinte continua.
 */
@Injectable()
export class RetentionService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(RetentionService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: RetentionPolicy,
    private readonly foundItems: FoundItemsService,
    private readonly lostItems: LostItemsService,
    private readonly suggestions: SuggestionsForDesk,
    private readonly notifications: NotificationCenterService,
  ) {}

  onApplicationBootstrap() {
    if (this.policy.intervalMs === 0) return;
    void this.runSafely();
    this.timer = setInterval(
      () => void this.runSafely(),
      this.policy.intervalMs,
    );
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** Uma falha fica no log e a api continua: tenta-se outra vez na passagem seguinte. */
  private async runSafely(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.run();
    } catch (error) {
      this.logger.error(`A tarefa de retenção falhou: ${String(error)}`);
    } finally {
      this.running = false;
    }
  }

  async run(now = new Date()): Promise<RetentionResult> {
    // Os objetos primeiro: uma perda que fica sem objeto volta a «Aberto» e já pode
    // expirar nesta passagem.
    const disposed = await this.disposeUnclaimed(now);
    const expired = await this.expireReports(now);
    const anonymized = await this.anonymizeClosed(now);
    const result = { ...disposed, expired, ...anonymized };

    for (const [action, count] of Object.entries(result)) {
      records.inc({ action }, count);
    }
    lastSuccess.setToCurrentTime();
    // Só contagens: nem IDs nem textos (NFR-02).
    if (Object.values(result).some((count) => count > 0)) {
      this.logger.log(`Retenção: ${JSON.stringify(result)}`);
    }
    return result;
  }

  private async disposeUnclaimed(now: Date) {
    const count = { donated: 0, discarded: 0 };
    if (this.policy.unclaimedItemDays === 0) return count;

    // O dono foi avisado há pouco tempo e ainda pode vir ao balcão.
    const waiting = await this.suggestions.itemsNoticedSince(
      daysBefore(now, this.policy.noticeGraceDays),
    );
    const items = await this.foundItems.unclaimedSince(
      daysBefore(now, this.policy.unclaimedItemDays),
      waiting,
    );
    for (const item of items) {
      const destination = this.policy.destinationOf(item.categoryId);
      try {
        await this.prisma.$transaction(async (tx) => {
          await this.foundItems.dispose(tx, item, destination);
          const caseCodes = await this.suggestions.closeForItem(tx, item.id);
          await this.lostItems.reopenCases(tx, caseCodes);
        });
      } catch (error) {
        // O vigilante mexeu no objeto entretanto: fica como ele o deixou.
        if (error instanceof ConflictException) continue;
        throw error;
      }
      count[destination === 'DONATED' ? 'donated' : 'discarded'] += 1;
    }
    return count;
  }

  private async expireReports(now: Date): Promise<number> {
    if (this.policy.openReportDays === 0) return 0;
    return this.prisma.$transaction(async (tx) => {
      const ids = await this.lostItems.expireOpen(
        tx,
        daysBefore(now, this.policy.openReportDays),
        await this.suggestions.reportsWaiting(tx),
      );
      await this.suggestions.closeForReports(tx, ids);
      return ids.length;
    });
  }

  /** Tudo ou nada: um caso não pode ficar com a perda anonimizada e o aviso por apagar. */
  private async anonymizeClosed(now: Date) {
    if (this.policy.closedCaseDays === 0) {
      return {
        anonymizedReports: 0,
        anonymizedItems: 0,
        anonymizedConfirmations: 0,
      };
    }
    const before = daysBefore(now, this.policy.closedCaseDays);
    return this.prisma.$transaction(async (tx) => {
      const reportIds = await this.lostItems.anonymizeClosed(tx, before);
      const itemIds = await this.foundItems.anonymizeClosed(tx, before);
      const suggestionIds = await this.suggestions.anonymize(tx, {
        reportIds,
        itemIds,
      });
      await this.notifications.forgetSuggestions(tx, suggestionIds);

      // As decisões do balcão são da F3. O vigilante que decidiu fica, até à auditoria
      // (US-03). O motivo não pode ficar vazio: a tabela exige-o numa rejeição.
      const rejected = await tx.deskConfirmation.updateMany({
        where: {
          status: 'REJECTED',
          updatedAt: { lt: before },
          rejectionReason: { not: ANONYMIZED },
        },
        data: { rejectionReason: ANONYMIZED, caseCode: null },
      });
      const handedOver = await tx.deskConfirmation.updateMany({
        where: {
          status: 'HANDED_OVER',
          updatedAt: { lt: before },
          caseCode: { not: null },
        },
        data: { caseCode: null },
      });
      return {
        anonymizedReports: reportIds.length,
        anonymizedItems: itemIds.length,
        anonymizedConfirmations: rejected.count + handedOver.count,
      };
    });
  }
}
