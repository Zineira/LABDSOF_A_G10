import { Injectable, Logger } from '@nestjs/common';
import {
  resolveCorrelationId,
  runWithCorrelationId,
} from '../logging/correlation.js';
import type { DomainEvent } from './event.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

export type EventHandler<E extends DomainEvent = DomainEvent> = (
  event: E,
) => Promise<void> | void;

/**
 * Publica eventos. Injeta-se pela classe: `constructor(private events: EventPublisher)`.
 * Na api, quem grava dados publica pelo outbox (`OutboxService`), não diretamente.
 */
export abstract class EventPublisher {
  abstract publish(event: DomainEvent): Promise<void>;
}

/**
 * Regista um consumidor de um tipo de evento. Cada `consumer` tem a sua fila,
 * os seus retries e a sua dead-letter queue, e o mesmo evento só lhe chega uma vez.
 * O nome tem de ser estável (por exemplo "matching" ou "notifications"): é o nome da fila.
 */
export abstract class EventSubscriber {
  abstract subscribe<E extends DomainEvent>(
    type: E['type'],
    consumer: string,
    handler: EventHandler<E>,
  ): void;
}

/** Os eventos já tratados por cada consumidor, para ignorar repetidos (ADR-005). */
export abstract class ProcessedEvents {
  abstract has(consumer: string, eventId: string): Promise<boolean>;
  abstract add(consumer: string, eventId: string): Promise<void>;
}

/** Guarda em memória: perde-se ao reiniciar. Serve para testes e para quem não tem base de dados. */
export class InMemoryProcessedEvents implements ProcessedEvents {
  private readonly seen = new Set<string>();

  has(consumer: string, eventId: string): Promise<boolean> {
    return Promise.resolve(this.seen.has(`${consumer}:${eventId}`));
  }

  add(consumer: string, eventId: string): Promise<void> {
    this.seen.add(`${consumer}:${eventId}`);
    return Promise.resolve();
  }
}

/**
 * O correlation ID com que se trata um evento: o do pedido que o criou ou,
 * sem ele, o próprio eventId. Assim, as tentativas e os vários consumidores do
 * mesmo evento têm o mesmo ID nos logs (EN-05).
 */
export function eventCorrelationId(event: {
  correlationId?: string;
  eventId?: string;
}): string {
  return resolveCorrelationId(event.correlationId ?? event.eventId);
}

/** Corre o handler só se o consumidor ainda não tratou este evento; se falhar, não o marca. */
export function onlyOnce<E extends DomainEvent>(
  processed: ProcessedEvents,
  consumer: string,
  handler: EventHandler<E>,
): EventHandler<E> {
  return async (event) => {
    if (await processed.has(consumer, event.eventId)) return;
    await handler(event);
    await processed.add(consumer, event.eventId);
  };
}

/**
 * Entrega os eventos no mesmo processo. É o que se usa sem `RABBITMQ_URL`
 * (desenvolvimento e testes). Um handler que falha só fica no log: os retries
 * e a dead-letter queue são do RabbitMQ.
 */
@Injectable()
export class InMemoryEventBus implements EventPublisher, EventSubscriber {
  private readonly logger = new Logger(InMemoryEventBus.name);
  private readonly handlers = new Map<string, EventHandler<any>[]>();

  constructor(
    private readonly processed: ProcessedEvents = new InMemoryProcessedEvents(),
  ) {}

  subscribe<E extends DomainEvent>(
    type: E['type'],
    consumer: string,
    handler: EventHandler<E>,
  ): void {
    this.handlers.set(type, [
      ...(this.handlers.get(type) ?? []),
      onlyOnce(this.processed, consumer, handler),
    ]);
  }

  async publish(event: DomainEvent): Promise<void> {
    for (const handler of this.handlers.get(event.type) ?? []) {
      // Cada handler corre com o correlation ID do evento, como no RabbitMQ.
      await runWithCorrelationId(eventCorrelationId(event), async () => {
        try {
          await handler(event);
        } catch (error) {
          this.logger.error(
            `Falhou o handler de ${event.type} (${event.eventId}): ${String(error)}`,
          );
        }
      });
    }
  }
}
