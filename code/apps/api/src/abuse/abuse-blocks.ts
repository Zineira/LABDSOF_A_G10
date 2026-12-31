import { Injectable, Logger } from '@nestjs/common';
import { Counter } from 'prom-client';
import { metrics } from '../metrics/metrics.js';

/** O limite que se passou. É a label da métrica, por isso a lista é fechada. */
export type BlockReason =
  'ip' | 'chat_rate' | 'chat_concurrent' | 'open_reports' | 'desk_rejections';

const blocks = new Counter({
  name: 'abuse_blocks_total',
  help: 'Pedidos recusados pelos limites contra abuso, por limite',
  labelNames: ['reason'] as const,
  registers: [metrics],
});

/**
 * Regista cada bloqueio (US-23). É o registo provisório até à auditoria (US-03), que
 * passa a guardar os bloqueios a partir daqui.
 */
@Injectable()
export class AbuseBlocks {
  private readonly logger = new Logger('Abuse');

  /** `userId` é a pessoa bloqueada. O IP nunca vai para os logs (NFR-02, T-13). */
  record(reason: BlockReason, userId?: string): void {
    blocks.inc({ reason });
    this.logger.warn(
      userId
        ? `Limite ${reason} atingido pelo utilizador ${userId}`
        : `Limite ${reason} atingido`,
    );
  }
}
