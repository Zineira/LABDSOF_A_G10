import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  CORRELATION_HEADER,
  resolveCorrelationId,
  runWithCorrelationId,
} from './correlation.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

/**
 * Dá um correlation ID a cada pedido e escreve uma linha de log quando a
 * resposta termina.
 *
 * A linha leva a rota (/lost-items/:id) e nunca o URL, a query, o corpo, o IP
 * ou o user-agent, para os IDs e os dados pessoais não irem para os logs (NFR-02, T-13).
 */
@Injectable()
export class CorrelationMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction) {
    const correlationId = resolveCorrelationId(req.headers[CORRELATION_HEADER]);
    res.setHeader(CORRELATION_HEADER, correlationId);

    const start = performance.now();
    res.on('finish', () => {
      runWithCorrelationId(correlationId, () =>
        this.logRequest(req, res, Math.round(performance.now() - start)),
      );
    });

    runWithCorrelationId(correlationId, next);
  }

  private logRequest(req: Request, res: Response, durationMs: number) {
    // Um pedido que não chegou a nenhuma rota (404) fica sem rota.
    const route: string | null = req.route?.path ?? null;
    const status = res.statusCode;

    // O Docker chama o /health a cada 10 s: só se regista quando falha.
    if (route === '/health' && status < 400) {
      return;
    }

    const entry = { method: req.method, route, status, durationMs };
    if (status >= 500) {
      this.logger.error('request', entry);
    } else if (status >= 400) {
      this.logger.warn('request', entry);
    } else {
      this.logger.log('request', entry);
    }
  }
}
