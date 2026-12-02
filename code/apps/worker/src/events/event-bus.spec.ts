import { Test } from '@nestjs/testing';
import { createEvent, type DomainEvent } from './event.js';
import {
  EventPublisher,
  EventSubscriber,
  InMemoryEventBus,
} from './event-bus.js';
import { EventsModule } from './events.module.js';

type Ping = DomainEvent<'Ping'> & { itemId: string };

describe('createEvent', () => {
  it('fills a unique eventId and occurredAt', () => {
    const a = createEvent<Ping>({ type: 'Ping', itemId: '1' });
    const b = createEvent<Ping>({ type: 'Ping', itemId: '1' });

    expect(a.eventId).not.toBe(b.eventId);
    expect(new Date(a.occurredAt).toISOString()).toBe(a.occurredAt);
    expect(a).toMatchObject({ type: 'Ping', itemId: '1' });
  });
});

describe('InMemoryEventBus', () => {
  it('delivers an event only to the handlers of its type', async () => {
    const bus = new InMemoryEventBus();
    const ping = vi.fn();
    const other = vi.fn();
    bus.subscribe<Ping>('Ping', ping);
    bus.subscribe('Other', other);

    const event = createEvent<Ping>({ type: 'Ping', itemId: '1' });
    await bus.publish(event);

    expect(ping).toHaveBeenCalledWith(event);
    expect(other).not.toHaveBeenCalled();
  });

  it('keeps delivering when one handler fails', async () => {
    const bus = new InMemoryEventBus();
    const after = vi.fn();
    bus.subscribe('Ping', () => {
      throw new Error('boom');
    });
    bus.subscribe('Ping', after);

    await expect(
      bus.publish(createEvent<Ping>({ type: 'Ping', itemId: '1' })),
    ).resolves.toBeUndefined();
    expect(after).toHaveBeenCalledOnce();
  });

  it('is the same instance behind EventPublisher and EventSubscriber', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [EventsModule],
    }).compile();
    const handler = vi.fn();
    moduleRef.get(EventSubscriber).subscribe('Ping', handler);

    await moduleRef
      .get(EventPublisher)
      .publish(createEvent<Ping>({ type: 'Ping', itemId: '1' }));

    expect(handler).toHaveBeenCalledOnce();
  });
});
