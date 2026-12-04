import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '../auth/decorators.js';
import { metrics } from './metrics.js';

// Este ficheiro é igual na api e no worker, exceto o @Public() (o worker não tem
// login): mudar nos dois.

/**
 * Métricas para o Prometheus. Só a web fica exposta em produção (ADR-008),
 * por isso este endpoint só se vê na rede interna e não pede sessão.
 */
@Public()
@Controller('metrics')
export class MetricsController {
  @Get()
  @Header('Content-Type', metrics.contentType)
  read(): Promise<string> {
    return metrics.metrics();
  }
}
