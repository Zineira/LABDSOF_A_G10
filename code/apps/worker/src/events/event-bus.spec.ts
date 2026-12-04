import {
  getCorrelationId,
  runWithCorrelationId,
} from '../logging/correlation.js';
import { createEvent, type DomainEvent } from './event.js';
import {
  eventCorrelationId,
  InMemoryEventBus,
  InMemoryProcessedEvents,
  onlyOnce,
} from './event-bus.js';
import { RabbitMqEventBus, retryDelays } from './rabbitmq-event-bus.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

type Ping = DomainEvent<'Ping'> & { itemId: string };
const ping = () => createEvent<Ping>({ type: 'Ping', itemId: '1' });

describe('createEvent', () => {
  it('fills a unique eventId and occurredAt', () => {
    const a = ping();
    const b = ping();

    expect(a.eventId).not.toBe(b.eventId);
    expect(new Date(a.occurredAt).toISOString()).toBe(a.occurredAt);
    expect(a).toMatchObject({ type: 'Ping', itemId: '1' });
  });

  it('takes the correlation id of the request being handled', () => {
    expect(runWithCorrelationId('req-1', ping).correlationId).toBe('req-1');
  });

  it('keeps a correlation id given in the fields', () => {
    const event = runWithCorrelationId('req-1', () =>
      createEvent<Ping>({ type: 'Ping', itemId: '1', correlationId: 'req-2' }),
    );

    expect(event.correlationId).toBe('req-2');
  });

  it('leaves the correlation id out when there is no request', () => {
    expect(ping()).not.toHaveProperty('correlationId');
  });
});

describe('eventCorrelationId', () => {
  it('uses the correlation id of the event, or else its eventId', () => {
    expect(eventCorrelationId({ correlationId: 'req-1', eventId: 'e-1' })).toBe(
      'req-1',
    );
    expect(eventCorrelationId({ eventId: 'e-1' })).toBe('e-1');
  });

  it('replaces an invalid value, so it cannot break the logs', () => {
    const id = eventCorrelationId({ correlationId: 'bad id\n' });

    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('onlyOnce', () => {
  it('runs the handler once per consumer and event', async () => {
    const processed = new InMemoryProcessedEvents();
    const a = vi.fn();
    const b = vi.fn();
    const event = ping();

    await onlyOnce(processed, 'a', a)(event);
    await onlyOnce(processed, 'a', a)(event);
    await onlyOnce(processed, 'b', b)(event);

    expect(a).toHaveBeenCalledOnce();
    expect(b).toHaveBeenCalledOnce();
  });

  it('does not mark the event when the handler fails, so a retry runs it again', async () => {
    const processed = new InMemoryProcessedEvents();
    const handler = vi
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(undefined);
    const event = ping();

    await expect(onlyOnce(processed, 'a', handler)(event)).rejects.toThrow();
    await onlyOnce(processed, 'a', handler)(event);

    expect(handler).toHaveBeenCalledTimes(2);
  });
});

describe('InMemoryEventBus', () => {
  it('delivers an event only to the handlers of its type', async () => {
    const bus = new InMemoryEventBus();
    const onPing = vi.fn();
    const onOther = vi.fn();
    bus.subscribe<Ping>('Ping', 'a', onPing);
    bus.subscribe('Other', 'b', onOther);

    const event = ping();
    await bus.publish(event);

    expect(onPing).toHaveBeenCalledWith(event);
    expect(onOther).not.toHaveBeenCalled();
  });

  it('ignores the same event published twice', async () => {
    const bus = new InMemoryEventBus();
    const handler = vi.fn();
    bus.subscribe('Ping', 'a', handler);

    const event = ping();
    await bus.publish(event);
    await bus.publish(event);

    expect(handler).toHaveBeenCalledOnce();
  });

  it('runs each handler with the correlation id of the event', async () => {
    const bus = new InMemoryEventBus();
    const seen: (string | undefined)[] = [];
    bus.subscribe('Ping', 'a', () => void seen.push(getCorrelationId()));

    await bus.publish(runWithCorrelationId('req-1', ping));
    const withoutRequest = ping();
    await bus.publish(withoutRequest);

    expect(seen).toEqual(['req-1', withoutRequest.eventId]);
  });

  it('keeps delivering when one handler fails', async () => {
    const bus = new InMemoryEventBus();
    const after = vi.fn();
    bus.subscribe('Ping', 'a', () => {
      throw new Error('boom');
    });
    bus.subscribe('Ping', 'b', after);

    await expect(bus.publish(ping())).resolves.toBeUndefined();
    expect(after).toHaveBeenCalledOnce();
  });
});

describe('retryDelays', () => {
  it('defaults to the ADR-005 delays', () => {
    expect(retryDelays()).toEqual([5000, 30000, 120000]);
    expect(retryDelays('10,20')).toEqual([10, 20]);
  });
});

describe('RabbitMqEventBus with the connection down', () => {
  // Canal fechado: o ack e o nack lançam e o publish falha.
  const closedChannel = {
    ack: vi.fn(() => {
      throw new Error('Channel closed');
    }),
    nack: vi.fn(() => {
      throw new Error('Channel closed');
    }),
    publish: vi.fn((...args: unknown[]) =>
      (args.at(-1) as (error: Error) => void)(new Error('Channel closed')),
    ),
  };
  const deliver = (handler: () => Promise<void>) => {
    const bus = new RabbitMqEventBus({
      url: 'amqp://unused',
      service: 'test',
      retryDelaysMs: [10],
      processed: new InMemoryProcessedEvents(),
    });
    const message = {
      content: Buffer.from(JSON.stringify(ping())),
      properties: { headers: {} },
    };
    return (bus as any).deliver(closedChannel, 'test.c', handler, message);
  };

  it('runs the handler with the correlation id of the message', async () => {
    const bus = new RabbitMqEventBus({
      url: 'amqp://unused',
      service: 'test',
      retryDelaysMs: [10],
      processed: new InMemoryProcessedEvents(),
    });
    const channel = { ack: vi.fn() };
    const event = runWithCorrelationId('req-1', ping);
    const message = {
      content: Buffer.from(JSON.stringify(event)),
      properties: {
        headers: {},
        correlationId: 'req-1',
        messageId: event.eventId,
      },
    };
    let seen: string | undefined;

    await (bus as any).deliver(
      channel,
      'test.c',
      () => {
        seen = getCorrelationId();
      },
      message,
    );

    expect(seen).toBe('req-1');
    expect(channel.ack).toHaveBeenCalled();
  });

  it('does not reject when the ack fails after the handler succeeds', async () => {
    await expect(deliver(async () => {})).resolves.toBeUndefined();
    expect(closedChannel.ack).toHaveBeenCalled();
  });

  it('does not reject when the retry and the nack both fail', async () => {
    await expect(
      deliver(async () => {
        throw new Error('boom');
      }),
    ).resolves.toBeUndefined();
    expect(closedChannel.nack).toHaveBeenCalled();
  });
});
