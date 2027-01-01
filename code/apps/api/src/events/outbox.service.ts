import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { DomainEvent } from './event.js';
import { EventPublisher } from './event-bus.js';
import { watchOutbox } from './outbox-metrics.js';

/**
 * Outbox da api (ADR-005). Quem grava dados e publica um evento faz as duas
 * coisas na mesma transação:
 *
 *   await prisma.$transaction(async (tx) => {
 *     const report = await tx.lostItemReport.create({ data });
 *     await outbox.add(tx, createEvent<LostItemReported>({ type: 'LostItemReported', ... }));
 *   });
 *
 * Um ciclo publica depois o que estiver por publicar. Se o broker estiver em
 * baixo, os eventos esperam aqui; a mesma linha pode sair duas vezes (por
 * exemplo, se a api cair entre publicar e marcar), e os consumidores ignoram-na.
 */
@Injectable()
export class OutboxService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(OutboxService.name);
  private readonly intervalMs: number;
  private timer?: NodeJS.Timeout;
  private running = false;
  private brokerDown = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly publisher: EventPublisher,
    config: ConfigService,
  ) {
    this.intervalMs = Number(config.get('OUTBOX_INTERVAL_MS', 1000));
  }

  add(tx: Prisma.TransactionClient, event: DomainEvent): Promise<unknown> {
    return tx.outboxEvent.create({
      data: {
        id: event.eventId,
        type: event.type,
        payload: event as unknown as Prisma.InputJsonObject,
      },
    });
  }

  /**
   * Apaga os eventos com a descrição destas perdas, publicados ou não (US-04): a linha
   * fica na tabela depois de publicada, e era uma cópia do que a pessoa escreveu.
   */
  async forgetReports(
    tx: Prisma.TransactionClient,
    lostReportIds: string[],
  ): Promise<void> {
    if (lostReportIds.length === 0) return;
    await tx.$executeRaw`
      DELETE FROM cases.outbox_events
      WHERE type = 'LostItemReported'
        AND payload->>'lostReportId' = ANY(${lostReportIds})`;
  }

  onApplicationBootstrap() {
    watchOutbox(() =>
      this.prisma.outboxEvent.count({ where: { publishedAt: null } }),
    );
    this.timer = setInterval(() => void this.publishPending(), this.intervalMs);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** Publica por ordem; para no primeiro erro, para não trocar a ordem dos eventos. */
  async publishPending(batchSize = 50): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    let published = 0;
    try {
      const pending = await this.prisma.outboxEvent.findMany({
        where: { publishedAt: null },
        orderBy: { createdAt: 'asc' },
        take: batchSize,
      });
      for (const row of pending) {
        await this.publisher.publish(row.payload as unknown as DomainEvent);
        // `updateMany`: a linha pode ter sido apagada entretanto (`forgetReports`).
        await this.prisma.outboxEvent.updateMany({
          where: { id: row.id },
          data: { publishedAt: new Date() },
        });
        published++;
      }
      if (this.brokerDown) this.logger.log('Outbox: a publicar outra vez');
      this.brokerDown = false;
    } catch (error) {
      // Só avisa uma vez por falha, para não encher o log a cada segundo.
      if (!this.brokerDown)
        this.logger.warn(`Outbox: eventos em espera (${String(error)})`);
      this.brokerDown = true;
    } finally {
      this.running = false;
    }
    return published;
  }
}
