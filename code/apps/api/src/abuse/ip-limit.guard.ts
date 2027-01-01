import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AbuseBlocks } from './abuse-blocks.js';
import { AbuseLimits } from './abuse-limits.js';
import { TooManyRequestsException } from './too-many-requests.js';
import { WindowCounter } from './window-counter.js';

// Chamados pelo Docker e pelo Prometheus: não contam, para um pico não os parar.
const PROBES = new Set(['/health', '/metrics']);

/** Limita os pedidos por IP em toda a api, com ou sem sessão (US-23, T-02). */
@Injectable()
export class IpLimitGuard implements CanActivate {
  private readonly requests: WindowCounter;

  constructor(
    limits: AbuseLimits,
    private readonly blocks: AbuseBlocks,
  ) {
    this.requests = new WindowCounter(limits.ipPerMinute, 60_000);
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (PROBES.has(request.path)) return true;

    const ip = request.ip ?? 'unknown';
    const now = Date.now();
    const wait = this.requests.retryAfter(ip, now);
    if (wait > 0) {
      this.blocks.record('ip');
      throw new TooManyRequestsException(
        'Demasiados pedidos. Tenta novamente daqui a pouco.',
        wait,
      );
    }
    this.requests.add(ip, now);
    return true;
  }
}
