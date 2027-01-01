import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/session-token.js';
import { AbuseBlocks } from './abuse-blocks.js';
import { AbuseLimits } from './abuse-limits.js';
import { TooManyRequestsException } from './too-many-requests.js';
import { WindowCounter } from './window-counter.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/**
 * Limita as mensagens ao assistente por pessoa (US-23, T-10): por minuto, por dia e ao
 * mesmo tempo. O último é o que protege o CPU: sem ele, uma pessoa podia pôr todas as
 * mensagens do minuto a correr em simultâneo.
 */
@Injectable()
export class ChatLimiter {
  private readonly perMinute: WindowCounter;
  private readonly perDay: WindowCounter;
  private readonly running = new Map<string, number>();

  constructor(
    private readonly limits: AbuseLimits,
    private readonly blocks: AbuseBlocks,
  ) {
    this.perMinute = new WindowCounter(limits.chatPerMinute, MINUTE);
    this.perDay = new WindowCounter(limits.chatPerDay, DAY);
  }

  /** Corre `work` se a pessoa estiver dentro dos limites; senão, lança 429. */
  async run<T>(
    user: Pick<AuthUser, 'id' | 'role'>,
    work: () => Promise<T>,
  ): Promise<T> {
    const userId = user.id;
    const now = Date.now();
    const running = this.running.get(userId) ?? 0;
    if (
      this.limits.chatConcurrent > 0 &&
      running >= this.limits.chatConcurrent
    ) {
      this.blocks.record('chat_concurrent', user);
      throw new TooManyRequestsException(
        'O assistente ainda está a responder às tuas mensagens. Espera pela resposta.',
        10,
      );
    }
    const dayWait = this.perDay.retryAfter(userId, now);
    const wait = Math.max(dayWait, this.perMinute.retryAfter(userId, now));
    if (wait > 0) {
      this.blocks.record('chat_rate', user);
      throw new TooManyRequestsException(
        dayWait > 0
          ? 'Chegaste ao máximo de mensagens por dia. Podes registar a perda no formulário.'
          : 'Enviaste muitas mensagens seguidas. Espera um minuto e tenta novamente.',
        wait,
      );
    }

    this.perMinute.add(userId, now);
    this.perDay.add(userId, now);
    this.running.set(userId, running + 1);
    try {
      return await work();
    } finally {
      const left = (this.running.get(userId) ?? 1) - 1;
      if (left > 0) this.running.set(userId, left);
      else this.running.delete(userId);
    }
  }
}
