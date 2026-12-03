import { Controller, Get, Header } from '@nestjs/common';
import { metrics } from './metrics.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

/**
 * Métricas para o Prometheus. Só a web fica exposta em produção (ADR-008),
 * por isso este endpoint só se vê na rede interna.
 */
@Controller('metrics')
export class MetricsController {
  @Get()
  @Header('Content-Type', metrics.contentType)
  read(): Promise<string> {
    return metrics.metrics();
  }
}
