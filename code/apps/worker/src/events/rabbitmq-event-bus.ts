import { Logger, OnModuleDestroy } from '@nestjs/common';
import {
  connect,
  type Channel,
  type ChannelModel,
  type ConfirmChannel,
  type ConsumeMessage,
  type Options,
  type RecoveringChannelModel,
} from 'amqplib';
import { runWithCorrelationId } from '../logging/correlation.js';
import type { DomainEvent } from './event.js';
import {
  eventCorrelationId,
  type EventHandler,
  EventPublisher,
  EventSubscriber,
  onlyOnce,
  type ProcessedEvents,
} from './event-bus.js';
import {
  type DeliveryOutcome,
  type QueueSize,
  recordDelivery,
  recordPublish,
  watchBroker,
} from './event-metrics.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.
//
// Topologia (ADR-005), para cada consumidor C do serviço S:
//   exchange "events" (topic) --tipo do evento--> fila S.C
//   S.C falha -> S.C.retry.1 (espera 5 s) -> volta a S.C
//             -> S.C.retry.2 (30 s) -> S.C.retry.3 (2 min) -> S.C.dlq
// Os eventos são persistentes e o publish espera a confirmação do broker.

export const EXCHANGE = 'events';
const ATTEMPT_HEADER = 'x-attempt';

/** Os retries do ADR-005 são 5 s, 30 s e 2 min; mudam-se com EVENT_RETRY_DELAYS_MS="5000,30000,120000". */
export function retryDelays(value = '5000,30000,120000'): number[] {
  return value.split(',').map(Number);
}

export type RabbitMqOptions = {
  url: string;
  /** Prefixo das filas: "api" ou "worker". */
  service: string;
  /** Espera antes de cada nova tentativa; depois da última, vai para a dead-letter queue. */
  retryDelaysMs: number[];
  processed: ProcessedEvents;
};

type Subscription = {
  type: string;
  queue: string;
  handler: EventHandler<any>;
};

export class RabbitMqEventBus
  implements EventPublisher, EventSubscriber, OnModuleDestroy
{
  private readonly logger = new Logger(RabbitMqEventBus.name);
  private readonly subscriptions: Subscription[] = [];
  private connection?: RecoveringChannelModel;
  /** Só existe enquanto há ligação: sem ela, o publish falha logo. */
  private channel?: ConfirmChannel;
  /** A ligação atual e um canal só para ler o tamanho das filas (métricas). */
  private model?: ChannelModel;
  private statsChannel?: Channel;
  private statsFailing = false;

  constructor(private readonly options: RabbitMqOptions) {
    watchBroker({
      connected: () => this.channel !== undefined,
      queueSizes: () => this.queueSizes(),
    });
  }

  /** Não espera pelo broker: a api arranca e funciona sem ele (NFR-03). */
  async start(): Promise<void> {
    this.connection = await connect(this.options.url, {
      recovery: {
        maxDelay: 10_000,
        waitForConnect: false,
        setup: (model: ChannelModel) => this.setup(model),
      },
    });
    this.connection.on('disconnect', (error: Error) => {
      this.channel = undefined;
      this.model = undefined;
      this.statsChannel = undefined;
      this.logger.warn(`Sem ligação ao broker: ${error.message}`);
    });
    this.connection.on('error', (error: Error) =>
      this.logger.warn(`Erro na ligação ao broker: ${error.message}`),
    );
  }

  /** Para os testes: espera pela primeira ligação. */
  async waitForConnect(): Promise<void> {
    await this.connection?.waitForConnect();
    while (!this.channel) await new Promise((r) => setTimeout(r, 20));
  }

  async onModuleDestroy(): Promise<void> {
    this.channel = undefined;
    this.model = undefined;
    this.statsChannel = undefined;
    await this.connection?.close().catch(() => undefined);
  }

  async publish(event: DomainEvent): Promise<void> {
    const channel = this.channel;
    if (!channel) {
      recordPublish(event.type, false);
      throw new Error('Broker indisponível');
    }
    try {
      await this.send(
        channel,
        EXCHANGE,
        event.type,
        Buffer.from(JSON.stringify(event)),
        {
          messageId: event.eventId,
          type: event.type,
          correlationId: event.correlationId,
        },
      );
    } catch (error) {
      recordPublish(event.type, false);
      throw error;
    }
    recordPublish(event.type, true);
  }

  subscribe<E extends DomainEvent>(
    type: E['type'],
    consumer: string,
    handler: EventHandler<E>,
  ): void {
    const subscription = {
      type,
      queue: `${this.options.service}.${consumer}`,
      handler: onlyOnce(this.options.processed, consumer, handler),
    };
    this.subscriptions.push(subscription);
    // Se já há ligação, liga já; senão, o setup trata disso quando ligar.
    if (this.channel)
      this.bind(this.channel, subscription).catch((error) =>
        this.logger.error(
          `Falhou a subscrição de ${subscription.queue}: ${error}`,
        ),
      );
  }

  /** Corre em cada (re)ligação: recria o canal, a topologia e os consumidores. */
  private async setup(model: ChannelModel): Promise<void> {
    const channel = await model.createConfirmChannel();
    await channel.prefetch(10);
    await channel.assertExchange(EXCHANGE, 'topic', { durable: true });
    for (const subscription of this.subscriptions)
      await this.bind(channel, subscription);
    this.model = model;
    this.statsChannel = undefined;
    this.channel = channel;
    this.logger.log('Ligado ao broker');
  }

  private async bind(
    channel: ConfirmChannel,
    { type, queue, handler }: Subscription,
  ): Promise<void> {
    await channel.assertQueue(queue, { durable: true });
    await channel.bindQueue(queue, EXCHANGE, type);
    await channel.assertQueue(`${queue}.dlq`, { durable: true });
    for (const [i, delay] of this.options.retryDelaysMs.entries())
      await channel.assertQueue(`${queue}.retry.${i + 1}`, {
        durable: true,
        arguments: {
          'x-message-ttl': delay,
          'x-dead-letter-exchange': '',
          'x-dead-letter-routing-key': queue,
        },
      });
    await channel.consume(queue, (message) => {
      if (message) void this.deliver(channel, queue, handler, message);
    });
  }

  /**
   * Trata a mensagem com o correlation ID do evento, que vem nas propriedades
   * da mensagem: os logs do handler, os do retry e os eventos que o handler
   * publicar levam-no (EN-05).
   */
  private deliver(
    channel: ConfirmChannel,
    queue: string,
    handler: EventHandler,
    message: ConsumeMessage,
  ): Promise<void> {
    const correlationId = eventCorrelationId({
      correlationId: message.properties.correlationId,
      eventId: message.properties.messageId,
    });
    return runWithCorrelationId(correlationId, () =>
      this.handle(channel, queue, handler, message),
    );
  }

  private async handle(
    channel: ConfirmChannel,
    queue: string,
    handler: EventHandler,
    message: ConsumeMessage,
  ): Promise<void> {
    const started = performance.now();
    const done = (outcome: DeliveryOutcome) =>
      recordDelivery(queue, outcome, (performance.now() - started) / 1000);
    const attempt = Number(message.properties.headers?.[ATTEMPT_HEADER] ?? 0);
    let event: DomainEvent | undefined;
    try {
      event = JSON.parse(message.content.toString()) as DomainEvent;
      await handler(event);
    } catch (error) {
      const next = attempt + 1;
      const target =
        event && next <= this.options.retryDelaysMs.length
          ? `${queue}.retry.${next}`
          : `${queue}.dlq`;
      this.logger.warn(
        `${queue}: falhou ${event?.type ?? 'mensagem inválida'} ` +
          `(${event?.eventId ?? '?'}), tentativa ${next}, vai para ${target}: ${String(error)}`,
      );
      try {
        await this.send(channel, '', target, message.content, {
          ...message.properties,
          headers: {
            ...message.properties.headers,
            [ATTEMPT_HEADER]: next,
            'x-error': String(error).slice(0, 500),
          },
        });
        this.settle(queue, () => channel.ack(message));
        done(target.endsWith('.dlq') ? 'dead_letter' : 'retry');
      } catch {
        // Sem confirmação do broker, a mensagem volta à fila: nada se perde.
        this.settle(queue, () => channel.nack(message, false, true));
        done('retry');
      }
      return;
    }
    this.settle(queue, () => channel.ack(message));
    done('success');
  }

  /** O tamanho de cada fila deste serviço e da sua dead-letter queue (NFR-06). */
  private async queueSizes(): Promise<QueueSize[]> {
    const queues = [...new Set(this.subscriptions.map((s) => s.queue))];
    try {
      const channel = await this.openStatsChannel();
      const sizes: QueueSize[] = [];
      for (const queue of queues) {
        const [main, dlq] = await Promise.all([
          channel.checkQueue(queue),
          channel.checkQueue(`${queue}.dlq`),
        ]);
        sizes.push({
          queue,
          messages: main.messageCount,
          deadLetters: dlq.messageCount,
        });
      }
      this.statsFailing = false;
      return sizes;
    } catch (error) {
      // Só avisa uma vez por falha: o Prometheus lê as métricas a cada poucos segundos.
      if (!this.statsFailing)
        this.logger.warn(
          `Não foi possível ler o tamanho das filas: ${String(error)}`,
        );
      this.statsFailing = true;
      return [];
    }
  }

  /**
   * Um canal à parte, porque o checkQueue de uma fila que não existe fecha o
   * canal: assim não fecha o que publica e consome. Fechado, abre-se outro.
   */
  private async openStatsChannel(): Promise<Channel> {
    if (this.statsChannel) return this.statsChannel;
    if (!this.model) throw new Error('Broker indisponível');
    const channel = await this.model.createChannel();
    channel.on('error', () => undefined);
    channel.on('close', () => {
      if (this.statsChannel === channel) this.statsChannel = undefined;
    });
    this.statsChannel = channel;
    return channel;
  }

  /**
   * Com a ligação em baixo, o ack e o nack lançam (o canal está fechado). Não pode
   * escapar: o deliver corre sem await e o processo terminava. O broker volta a
   * entregar a mensagem quando a ligação voltar.
   */
  private settle(queue: string, confirm: () => void): void {
    try {
      confirm();
    } catch (error) {
      this.logger.warn(
        `${queue}: não foi possível confirmar a mensagem, o broker volta a entregá-la: ${String(error)}`,
      );
    }
  }

  /** Publica e espera a confirmação do broker. */
  private send(
    channel: ConfirmChannel,
    exchange: string,
    routingKey: string,
    body: Buffer,
    properties: Options.Publish,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      channel.publish(
        exchange,
        routingKey,
        body,
        { ...properties, persistent: true, contentType: 'application/json' },
        (error) => (error ? reject(error) : resolve()),
      );
    });
  }
}
