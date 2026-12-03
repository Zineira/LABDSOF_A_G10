import { metrics } from '../metrics/metrics.js';
import { createEvent, type DomainEvent } from './event.js';
import { InMemoryProcessedEvents } from './event-bus.js';
import { recordDelivery, recordPublish, watchBroker } from './event-metrics.js';
import { RabbitMqEventBus } from './rabbitmq-event-bus.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

/** O valor de uma série, ou undefined se não aparece no /metrics. */
const value = async (
  name: string,
  labels: Record<string, string> = {},
  series = name,
) => {
  const metric = metrics.getSingleMetric(name);
  const { values } = await metric!.get();
  return values.find(
    (v) =>
      ((v as { metricName?: string }).metricName ?? name) === series &&
      Object.entries(labels).every(
        ([k, l]) => (v.labels as Record<string, unknown>)[k] === l,
      ),
  )?.value;
};

describe('event metrics', () => {
  it('counts publishes by type and result', async () => {
    const before =
      (await value('events_published_total', {
        type: 'MetricsPing',
        outcome: 'error',
      })) ?? 0;

    recordPublish('MetricsPing', false);

    expect(
      await value('events_published_total', {
        type: 'MetricsPing',
        outcome: 'error',
      }),
    ).toBe(before + 1);
  });

  it('counts deliveries and their time by queue and result', async () => {
    recordDelivery('metrics.q', 'dead_letter', 0.2);

    expect(
      await value('events_consumed_total', {
        queue: 'metrics.q',
        outcome: 'dead_letter',
      }),
    ).toBeGreaterThanOrEqual(1);
    expect(
      await value(
        'event_handler_duration_seconds',
        { queue: 'metrics.q', outcome: 'dead_letter' },
        'event_handler_duration_seconds_count',
      ),
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows the size of each queue and its dead-letter queue', async () => {
    watchBroker({
      connected: () => true,
      queueSizes: async () => [{ queue: 'api.c', messages: 3, deadLetters: 1 }],
    });

    const text = await metrics.metrics();

    expect(text).toContain('event_broker_connected 1');
    expect(text).toContain('event_queue_messages{queue="api.c"} 3');
    expect(text).toContain('event_dead_letter_messages{queue="api.c"} 1');
  });

  it('drops the queue sizes when the broker is down', async () => {
    watchBroker({
      connected: () => false,
      queueSizes: async () => [{ queue: 'api.c', messages: 3, deadLetters: 1 }],
    });

    const text = await metrics.metrics();

    expect(text).toContain('event_broker_connected 0');
    expect(text).not.toContain('event_queue_messages{');
    expect(text).not.toContain('event_dead_letter_messages{');
  });
});

describe('RabbitMqEventBus metrics', () => {
  type Ping = DomainEvent<'Ping'>;
  const confirmingChannel = () => ({
    ack: vi.fn(),
    nack: vi.fn(),
    publish: vi.fn((...args: unknown[]) =>
      (args.at(-1) as (error?: Error) => void)(),
    ),
  });
  const deliver = (
    queue: string,
    retryDelaysMs: number[],
    handler: () => void,
  ) => {
    const bus = new RabbitMqEventBus({
      url: 'amqp://unused',
      service: 'test',
      retryDelaysMs,
      processed: new InMemoryProcessedEvents(),
    });
    const message = {
      content: Buffer.from(JSON.stringify(createEvent<Ping>({ type: 'Ping' }))),
      properties: { headers: {} },
    };
    return (bus as any).deliver(confirmingChannel(), queue, handler, message);
  };
  const consumed = (queue: string, outcome: string) =>
    value('events_consumed_total', { queue, outcome });

  it('counts a handled delivery as success', async () => {
    await deliver('m.ok', [10], () => {});

    expect(await consumed('m.ok', 'success')).toBe(1);
  });

  it('counts a failure as retry while there are retries left', async () => {
    await deliver('m.retry', [10], () => {
      throw new Error('boom');
    });

    expect(await consumed('m.retry', 'retry')).toBe(1);
  });

  it('counts a failure after the last retry as dead_letter', async () => {
    await deliver('m.dead', [], () => {
      throw new Error('boom');
    });

    expect(await consumed('m.dead', 'dead_letter')).toBe(1);
  });

  it('counts a publish without a broker as an error', async () => {
    const bus = new RabbitMqEventBus({
      url: 'amqp://unused',
      service: 'test',
      retryDelaysMs: [10],
      processed: new InMemoryProcessedEvents(),
    });

    await expect(
      bus.publish(createEvent<DomainEvent<'NoBroker'>>({ type: 'NoBroker' })),
    ).rejects.toThrow();
    expect(
      await value('events_published_total', {
        type: 'NoBroker',
        outcome: 'error',
      }),
    ).toBe(1);
  });
});
