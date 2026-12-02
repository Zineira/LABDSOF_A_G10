import { Injectable, Logger } from '@nestjs/common';
import type { DomainEvent } from './event.js';

export type EventHandler<E extends DomainEvent = DomainEvent> = (
  event: E,
) => Promise<void> | void;

/**
 * Publica eventos. Injeta-se pela classe: `constructor(private events: EventPublisher)`.
 * Hoje a implementação é em memória; com o RabbitMQ (EN-04, fase 2) muda só o provider.
 */
export abstract class EventPublisher {
  abstract publish(event: DomainEvent): Promise<void>;
}

/** Regista handlers por tipo de evento. Os handlers têm de aceitar o mesmo evento duas vezes. */
export abstract class EventSubscriber {
  abstract subscribe<E extends DomainEvent>(
    type: E['type'],
    handler: EventHandler<E>,
  ): void;
}

/**
 * Entrega os eventos no mesmo processo, para desenvolver e testar antes do broker.
 * Não guarda nada: um evento publicado sem handlers perde-se, e um handler que
 * falha só fica no log (o broker é que vai ter retries e dead-letter queue).
 */
@Injectable()
export class InMemoryEventBus implements EventPublisher, EventSubscriber {
  private readonly logger = new Logger(InMemoryEventBus.name);
  private readonly handlers = new Map<string, EventHandler<any>[]>();

  subscribe<E extends DomainEvent>(
    type: E['type'],
    handler: EventHandler<E>,
  ): void {
    this.handlers.set(type, [...(this.handlers.get(type) ?? []), handler]);
  }

  async publish(event: DomainEvent): Promise<void> {
    for (const handler of this.handlers.get(event.type) ?? []) {
      try {
        await handler(event);
      } catch (error) {
        this.logger.error(
          `Falhou o handler de ${event.type} (${event.eventId}): ${String(error)}`,
        );
      }
    }
  }
}
