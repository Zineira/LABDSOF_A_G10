import { ConsoleLogger, LogLevel } from '@nestjs/common';
import { getCorrelationId } from './correlation.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

// Campos dos registos que nunca devem aparecer num log, mesmo por engano (NFR-02, T-13).
const PRIVATE_FIELDS = [
  'description',
  'location',
  'timeDescription',
  'details',
  'draft',
];

/**
 * Logger da aplicação: uma linha JSON por registo, com o correlation ID do
 * pedido em curso. Com LOG_FORMAT=text escreve texto legível, para desenvolvimento.
 */
export class AppLogger extends ConsoleLogger {
  constructor(format: string = 'json') {
    super({
      json: format !== 'text',
      // Os objetos passados depois da mensagem vão para o topo do JSON.
      flattenParams: true,
      redact: PRIVATE_FIELDS,
    });
  }

  protected override printMessages(
    messages: unknown[],
    context?: string,
    logLevel?: LogLevel,
    writeStreamType?: 'stdout' | 'stderr',
    errorStack?: unknown,
    params?: Record<string, any>,
  ) {
    const correlationId = getCorrelationId();
    super.printMessages(
      messages,
      context,
      logLevel,
      writeStreamType,
      errorStack,
      correlationId ? { correlationId, ...params } : params,
    );
  }
}
