import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { CorrelationMiddleware } from './correlation.middleware.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

/** Aplica o correlation ID e o log de cada pedido a todas as rotas. */
@Module({})
export class LoggingModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationMiddleware).forRoutes('{*path}');
  }
}
