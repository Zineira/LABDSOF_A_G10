import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EventPublisher,
  EventSubscriber,
  InMemoryEventBus,
  ProcessedEvents,
} from './event-bus.js';
import { OutboxService } from './outbox.service.js';
import { PrismaProcessedEvents } from './prisma-processed-events.js';
import { RabbitMqEventBus, retryDelays } from './rabbitmq-event-bus.js';

const EVENT_BUS = Symbol('EVENT_BUS');

/**
 * Global: qualquer módulo injeta `EventPublisher`, `EventSubscriber` e `OutboxService`.
 * Com `RABBITMQ_URL` usa o RabbitMQ; sem ela, entrega em memória (desenvolvimento e testes).
 */
@Global()
@Module({
  providers: [
    { provide: ProcessedEvents, useClass: PrismaProcessedEvents },
    {
      provide: EVENT_BUS,
      inject: [ConfigService, ProcessedEvents],
      useFactory: async (config: ConfigService, processed: ProcessedEvents) => {
        const url = config.get<string>('RABBITMQ_URL');
        if (!url) {
          // Em produção, sem broker a api e o worker não falam um com o outro.
          if (config.get('NODE_ENV') === 'production')
            throw new Error('RABBITMQ_URL é obrigatória em produção');
          new Logger('EventsModule').warn(
            'Sem RABBITMQ_URL: eventos entregues em memória',
          );
          return new InMemoryEventBus(processed);
        }
        const bus = new RabbitMqEventBus({
          url,
          service: 'api',
          retryDelaysMs: retryDelays(config.get('EVENT_RETRY_DELAYS_MS')),
          processed,
        });
        await bus.start();
        return bus;
      },
    },
    { provide: EventPublisher, useExisting: EVENT_BUS },
    { provide: EventSubscriber, useExisting: EVENT_BUS },
    OutboxService,
  ],
  exports: [EventPublisher, EventSubscriber, OutboxService],
})
export class EventsModule {}
