import { createEvent, type DomainEvent } from './event.js';
import {
  InMemoryEventBus,
  InMemoryProcessedEvents,
  onlyOnce,
} from './event-bus.js';
import { retryDelays } from './rabbitmq-event-bus.js';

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
