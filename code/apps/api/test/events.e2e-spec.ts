import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { connect } from 'amqplib';
import { createEvent, type DomainEvent } from '../src/events/event.js';
import { InMemoryProcessedEvents } from '../src/events/event-bus.js';
import {
  getCorrelationId,
  runWithCorrelationId,
} from '../src/logging/correlation.js';
import { OutboxService } from '../src/events/outbox.service.js';
import { metrics } from '../src/metrics/metrics.js';
import { RabbitMqEventBus } from '../src/events/rabbitmq-event-bus.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Usa um RabbitMQ real (RABBITMQ_URL) e o PostgreSQL dos outros testes e2e.
// Cada teste tem o seu tipo de evento e o seu serviço, para as filas não se cruzarem.

type Ping = DomainEvent<string> & { n: number };

const url = process.env.RABBITMQ_URL;
if (!url) throw new Error('Os testes e2e de eventos precisam de RABBITMQ_URL');

const until = async (check: () => boolean | Promise<boolean>, ms = 5000) => {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) throw new Error('Timeout');
    await new Promise((r) => setTimeout(r, 25));
  }
};

describe('Events (e2e)', () => {
  const buses: RabbitMqEventBus[] = [];
  const queues: string[] = [];

  const newBus = async (retryDelaysMs = [50, 50]) => {
    const service = `test-${randomUUID().slice(0, 8)}`;
    const bus = new RabbitMqEventBus({
      url,
      service,
      retryDelaysMs,
      processed: new InMemoryProcessedEvents(),
    });
    await bus.start();
    await bus.waitForConnect();
    buses.push(bus);
    const queue = `${service}.c`;
    queues.push(queue, `${queue}.dlq`, `${queue}.retry.1`, `${queue}.retry.2`);
    return { bus, queue };
  };

  afterAll(async () => {
    await Promise.all(buses.map((b) => b.onModuleDestroy()));
    const model = await connect(url);
    const channel = await model.createChannel();
    for (const queue of queues) await channel.deleteQueue(queue);
    await model.close();
  });

  it('delivers a published event with its correlation id', async () => {
    const { bus } = await newBus();
    const type = `Ping-${randomUUID()}`;
    const received: Ping[] = [];
    bus.subscribe<Ping>(type, 'c', (e) => void received.push(e));
    // Espera que a fila exista antes de publicar.
    await new Promise((r) => setTimeout(r, 200));

    const event = createEvent<Ping>({ type, n: 1, correlationId: 'req-1' });
    await bus.publish(event);

    await until(() => received.length === 1);
    expect(received[0]).toEqual(event);
  });

  it('handles the same event only once', async () => {
    const { bus } = await newBus();
    const type = `Ping-${randomUUID()}`;
    const handler = vi.fn();
    bus.subscribe(type, 'c', handler);
    await new Promise((r) => setTimeout(r, 200));

    const event = createEvent<Ping>({ type, n: 1 });
    await bus.publish(event);
    await bus.publish(event);

    await until(() => handler.mock.calls.length === 1);
    await new Promise((r) => setTimeout(r, 300));
    expect(handler).toHaveBeenCalledOnce();
  });

  it('retries a failing handler and then succeeds', async () => {
    const { bus } = await newBus();
    const type = `Ping-${randomUUID()}`;
    const handler = vi
      .fn()
      .mockRejectedValueOnce(new Error('first'))
      .mockResolvedValueOnce(undefined);
    bus.subscribe(type, 'c', handler);
    await new Promise((r) => setTimeout(r, 200));

    await bus.publish(createEvent<Ping>({ type, n: 1 }));

    await until(() => handler.mock.calls.length === 2);
  });

  it('moves the event to the dead-letter queue after the last retry', async () => {
    const { bus, queue } = await newBus([50, 50]);
    const type = `Ping-${randomUUID()}`;
    const handler = vi.fn().mockRejectedValue(new Error('always'));
    bus.subscribe(type, 'c', handler);
    await new Promise((r) => setTimeout(r, 200));

    const event = createEvent<Ping>({ type, n: 1 });
    await bus.publish(event);

    // 1 tentativa + 2 retries, e depois a dead-letter queue.
    await until(() => handler.mock.calls.length === 3);
    const model = await connect(url);
    const channel = await model.createChannel();
    let dead: Buffer | undefined;
    await until(async () => {
      const message = await channel.get(`${queue}.dlq`, { noAck: true });
      dead = message ? message.content : undefined;
      return dead !== undefined;
    });
    await model.close();

    expect(JSON.parse(String(dead))).toEqual(event);
    expect(handler).toHaveBeenCalledTimes(3);
  });

  it('keeps outbox events until the broker accepts them, then publishes them', async () => {
    const { bus } = await newBus();
    const prisma = new PrismaService(
      new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }),
    );
    const type = `Ping-${randomUUID()}`;
    const received: Ping[] = [];
    bus.subscribe<Ping>(type, 'c', (e) => void received.push(e));
    await new Promise((r) => setTimeout(r, 200));

    const down = {
      publish: () => Promise.reject(new Error('broker em baixo')),
    };
    const config = new ConfigService({});
    const event = createEvent<Ping>({ type, n: 1 });
    await prisma.$transaction((tx) =>
      new OutboxService(prisma, down, config).add(tx, event),
    );

    try {
      expect(
        await new OutboxService(prisma, down, config).publishPending(),
      ).toBe(0);
      expect(
        (await prisma.outboxEvent.findUnique({ where: { id: event.eventId } }))
          ?.publishedAt,
      ).toBeNull();

      // Os outros testes, em paralelo, também deixam eventos no outbox, e cada chamada
      // publica no máximo 50, dos mais antigos para os mais novos: publica até chegar a este.
      const outbox = new OutboxService(prisma, bus, config);
      await until(async () => {
        await outbox.publishPending();
        return received.length === 1;
      }, 15_000);
      expect(received[0]).toEqual(event);
      expect(
        (await prisma.outboxEvent.findUnique({ where: { id: event.eventId } }))
          ?.publishedAt,
      ).not.toBeNull();
    } finally {
      await prisma.outboxEvent.delete({ where: { id: event.eventId } });
      await prisma.$disconnect();
    }
  }, 20_000);

  it('keeps the correlation id of the request from the outbox to the consumer, also on a retry', async () => {
    const { bus } = await newBus();
    const prisma = new PrismaService(
      new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }),
    );
    const type = `Ping-${randomUUID()}`;
    const seen: (string | undefined)[] = [];
    bus.subscribe<Ping>(type, 'c', () => {
      seen.push(getCorrelationId());
      if (seen.length === 1) throw new Error('first');
    });
    await new Promise((r) => setTimeout(r, 200));

    // O evento é criado durante um pedido; o outbox publica-o depois, fora dele.
    const event = runWithCorrelationId('req-e2e', () =>
      createEvent<Ping>({ type, n: 1 }),
    );
    const outbox = new OutboxService(prisma, bus, new ConfigService({}));
    await prisma.$transaction((tx) => outbox.add(tx, event));

    try {
      // Publica até chegar a este evento, como no teste anterior.
      await until(async () => {
        await outbox.publishPending();
        return seen.length === 2;
      }, 15_000);
      expect(seen).toEqual(['req-e2e', 'req-e2e']);
    } finally {
      await prisma.outboxEvent.delete({ where: { id: event.eventId } });
      await prisma.$disconnect();
    }
  }, 20_000);

  it('shows the size of the queue and of the dead-letter queue in /metrics', async () => {
    // Sem retries: o evento que falha vai logo para a dead-letter queue.
    const { bus, queue } = await newBus([]);
    const type = `Ping-${randomUUID()}`;
    const handler = vi.fn().mockRejectedValue(new Error('always'));
    bus.subscribe(type, 'c', handler);
    await new Promise((r) => setTimeout(r, 200));

    await bus.publish(createEvent<Ping>({ type, n: 1 }));

    await until(async () =>
      (await metrics.metrics()).includes(
        `event_dead_letter_messages{queue="${queue}"} 1`,
      ),
    );
    const text = await metrics.metrics();
    expect(text).toContain(`event_queue_messages{queue="${queue}"} 0`);
    expect(text).toContain('event_broker_connected 1');
    expect(text).toContain(
      `events_consumed_total{queue="${queue}",outcome="dead_letter"} 1`,
    );
  });
});
