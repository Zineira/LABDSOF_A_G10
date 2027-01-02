import { Turns, WaitedTooLongError } from './turns.js';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Turns', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('runs one task at a time, starting with the highest priority', async () => {
    const turns = new Turns(30_000);
    const order: number[] = [];
    let running = 0;
    const task = (priority: number) =>
      turns.run(priority, async () => {
        expect(++running).toBe(1);
        order.push(priority);
        await wait(1000);
        running--;
      });

    const all = Promise.all([0.5, 0.9, 0.7].map(task));
    await vi.runAllTimersAsync();
    await all;

    expect(order).toEqual([0.9, 0.7, 0.5]);
  });

  it('gives up on who waits too long, without starting the task', async () => {
    const turns = new Turns(30_000);
    const late = vi.fn();
    const first = turns.run(1, () => wait(40_000));
    const second = expect(turns.run(0.5, late)).rejects.toThrow(
      WaitedTooLongError,
    );

    await vi.runAllTimersAsync();
    await Promise.all([first, second]);

    expect(late).not.toHaveBeenCalled();
    // A fila continua a andar para quem chega depois.
    const next = turns.run(0.5, async () => 'feito');
    await vi.runAllTimersAsync();
    expect(await next).toBe('feito');
  });

  it('goes on when a task fails', async () => {
    const turns = new Turns(30_000);
    const failed = expect(
      turns.run(1, () => Promise.reject(new Error('down'))),
    ).rejects.toThrow('down');
    const next = turns.run(0.5, async () => 'feito');

    await vi.runAllTimersAsync();
    await failed;

    expect(await next).toBe('feito');
  });
});
