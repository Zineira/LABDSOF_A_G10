import { Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { recordHttpRequest } from '../metrics/metrics.js';
import {
  CORRELATION_HEADER,
  resolveCorrelationId,
  runWithCorrelationId,
} from './correlation.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

// Chamados a cada 10 s (Docker) e 15 s (Prometheus): ficam fora das métricas,
// para não baixarem a latência, e só vão para os logs quando falham.
const PROBES = new Set(['/health', '/metrics']);

/**
 * Dá um correlation ID a cada pedido e, quando a resposta termina, escreve uma
 * linha de log e conta o pedido nas métricas (EN-05, EN-06).
 *
 * A linha leva a rota (/lost-items/:id) e nunca o URL, a query, o corpo, o IP
 * ou o user-agent, para os IDs e os dados pessoais não irem para os logs (NFR-02, T-13).
 * É registado em setupHttp, antes dos leitores do corpo.
 */
export class CorrelationMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction) {
    const correlationId = resolveCorrelationId(req.headers[CORRELATION_HEADER]);
    res.setHeader(CORRELATION_HEADER, correlationId);

    const start = performance.now();
    res.on('finish', () => {
      runWithCorrelationId(correlationId, () =>
        this.finish(req, res, performance.now() - start),
      );
    });

    runWithCorrelationId(correlationId, next);
  }

  private finish(req: Request, res: Response, elapsedMs: number) {
    // Um pedido que não chegou a nenhuma rota (404, JSON inválido) fica sem rota.
    const route: string | null = req.route?.path ?? null;
    const status = res.statusCode;

    if (route && PROBES.has(route)) {
      if (status < 400) {
        return;
      }
    } else {
      recordHttpRequest(req.method, route, status, elapsedMs / 1000);
    }

    const entry = {
      method: req.method,
      route,
      status,
      durationMs: Math.round(elapsedMs),
    };
    if (status >= 500) {
      this.logger.error('request', entry);
    } else if (status >= 400) {
      this.logger.warn('request', entry);
    } else {
      this.logger.log('request', entry);
    }
  }
}
