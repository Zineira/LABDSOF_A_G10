import type { AbuseBlocks } from './abuse-blocks.js';
import type { AbuseLimits } from './abuse-limits.js';
import { ChatLimiter } from './chat-limiter.js';

const ana = { id: 'ana', role: 'MEMBER' as const };
const rui = { id: 'rui', role: 'MEMBER' as const };

function setup(overrides: Partial<AbuseLimits> = {}) {
  const record = vi.fn();
  const limiter = new ChatLimiter(
    {
      chatPerMinute: 3,
      chatPerDay: 5,
      chatConcurrent: 2,
      ...overrides,
    } as AbuseLimits,
    { record } as unknown as AbuseBlocks,
  );
  const send = (who = ana) => limiter.run(who, () => Promise.resolve('ok'));
  return { limiter, record, send };
}

describe('ChatLimiter', () => {
  beforeEach(() => vi.useFakeTimers({ now: 0 }));
  afterEach(() => vi.useRealTimers());

  it('blocks the message above the limit per minute, and only for that person', async () => {
    const { record, send } = setup();
    for (let i = 0; i < 3; i += 1) await send();

    await expect(send()).rejects.toMatchObject({
      status: 429,
      retryAfterSeconds: 60,
    });
    expect(record).toHaveBeenCalledExactlyOnceWith('chat_rate', ana);
    await expect(send(rui)).resolves.toBe('ok');
  });

  it('lets the person write again after a minute', async () => {
    const { send } = setup();
    for (let i = 0; i < 3; i += 1) await send();
    vi.advanceTimersByTime(60_000);

    await expect(send()).resolves.toBe('ok');
  });

  it('blocks above the limit per day, and points to the form', async () => {
    const { send } = setup();
    for (let i = 0; i < 5; i += 1) {
      await send();
      vi.advanceTimersByTime(60_000);
    }

    await expect(send()).rejects.toThrow('formulário');
  });

  it('does not run more messages of the same person at once than allowed', async () => {
    const { limiter, record, send } = setup();
    let finish = () => {};
    const slow = () =>
      limiter.run(ana, () => new Promise<void>((done) => (finish = done)));
    const first = slow();
    const finishFirst = finish;
    const second = slow();

    await expect(send()).rejects.toMatchObject({ status: 429 });
    expect(record).toHaveBeenCalledExactlyOnceWith('chat_concurrent', ana);

    finishFirst();
    await first;
    await expect(send()).resolves.toBe('ok');
    finish();
    await second;
  });

  it('frees the place when the assistant fails', async () => {
    const { limiter, send } = setup({ chatConcurrent: 1 });
    await expect(
      limiter.run(ana, () => Promise.reject(new Error('worker em baixo'))),
    ).rejects.toThrow('worker em baixo');

    await expect(send()).resolves.toBe('ok');
  });
});
