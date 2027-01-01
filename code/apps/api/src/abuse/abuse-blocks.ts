import { Injectable, Logger } from '@nestjs/common';
import { Counter } from 'prom-client';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/session-token.js';
import { metrics } from '../metrics/metrics.js';
import { WindowCounter } from './window-counter.js';

/** O limite que se passou. É a label da métrica, por isso a lista é fechada. */
export type BlockReason =
  'ip' | 'chat_rate' | 'chat_concurrent' | 'open_reports' | 'desk_rejections';

const HOUR = 60 * 60_000;

const blocks = new Counter({
  name: 'abuse_blocks_total',
  help: 'Pedidos recusados pelos limites contra abuso, por limite',
  labelNames: ['reason'] as const,
  registers: [metrics],
});

/**
 * Regista cada bloqueio (US-23): todos contam na métrica e ficam no log, e a auditoria
 * (US-03) guarda no máximo um por hora, por limite e por pessoa. A tabela da auditoria não
 * se pode limpar: com uma linha por pedido recusado, era o próprio abuso que a enchia.
 */
@Injectable()
export class AbuseBlocks {
  private readonly logger = new Logger('Abuse');
  private readonly audited = new WindowCounter(1, HOUR);

  constructor(private readonly audit: AuditService) {}

  /**
   * `actor` é quem fez o pedido; sem sessão (por IP), não há. `blockedId` é a pessoa
   * bloqueada, quando é outra: no balcão, quem pede é o vigilante. O IP nunca vai para os
   * logs nem para a auditoria (NFR-02, T-13).
   */
  record(
    reason: BlockReason,
    actor?: Pick<AuthUser, 'id' | 'role'>,
    blockedId?: string,
  ): void {
    const person = blockedId ?? actor?.id;
    blocks.inc({ reason });
    this.logger.warn(
      person
        ? `Limite ${reason} atingido pelo utilizador ${person}`
        : `Limite ${reason} atingido`,
    );

    const key = `${reason}:${person ?? ''}`;
    const now = Date.now();
    if (this.audited.retryAfter(key, now) > 0) return;
    this.audited.add(key, now);
    // Não se espera pela escrita, que não usa a transação de quem chama: essa desfaz-se com
    // a recusa. Se falhar, o erro fica no log e o pedido é recusado na mesma.
    void this.audit.recordRead({
      action: 'ABUSE_BLOCKED',
      actor,
      targetId: blockedId,
      detail: reason,
    });
  }
}
