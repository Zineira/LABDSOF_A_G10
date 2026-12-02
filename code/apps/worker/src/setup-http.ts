import type { NestExpressApplication } from '@nestjs/platform-express';
import { CorrelationMiddleware } from './logging/correlation.middleware.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

/**
 * Liga o correlation ID, o log e as métricas de cada pedido, e só depois os
 * leitores do corpo. Assim, um pedido com JSON inválido também tem ID, linha
 * de log e métrica. A app tem de ser criada com `bodyParser: false`.
 */
export function setupHttp(app: NestExpressApplication) {
  const correlation = new CorrelationMiddleware();
  app.use(correlation.use.bind(correlation));

  // Os mesmos leitores que o Nest regista quando bodyParser fica ligado.
  app.useBodyParser('json');
  app.useBodyParser('urlencoded', { extended: true });
}
