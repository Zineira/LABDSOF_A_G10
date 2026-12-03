import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EventPublisher,
  EventSubscriber,
  InMemoryEventBus,
  InMemoryProcessedEvents,
} from './event-bus.js';
import { RabbitMqEventBus, retryDelays } from './rabbitmq-event-bus.js';

const EVENT_BUS = Symbol('EVENT_BUS');

/**
 * Global: qualquer módulo injeta `EventPublisher` e `EventSubscriber`.
 * Com `RABBITMQ_URL` usa o RabbitMQ; sem ela, entrega em memória (desenvolvimento e testes).
 *
 * O worker não tem base de dados, por isso não tem outbox: publica diretamente
 * dentro do handler, e se o broker falhar o handler falha e o evento é repetido.
 * Os eventos tratados ficam em memória e perdem-se ao reiniciar; por isso cada
 * consumidor também tem de aceitar o mesmo evento duas vezes (como o de correspondência).
 */
@Global()
@Module({
  providers: [
    {
      provide: EVENT_BUS,
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        const processed = new InMemoryProcessedEvents();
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
          service: 'worker',
          retryDelaysMs: retryDelays(config.get('EVENT_RETRY_DELAYS_MS')),
          processed,
        });
        await bus.start();
        return bus;
      },
    },
    { provide: EventPublisher, useExisting: EVENT_BUS },
    { provide: EventSubscriber, useExisting: EVENT_BUS },
  ],
  exports: [EventPublisher, EventSubscriber],
})
export class EventsModule {}
