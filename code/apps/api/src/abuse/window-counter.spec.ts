import { WindowCounter } from './window-counter.js';

const MINUTE = 60_000;

describe('WindowCounter', () => {
  it('blocks after the limit and says how long to wait', () => {
    const counter = new WindowCounter(2, MINUTE);
    counter.add('ana', 0);
    expect(counter.retryAfter('ana', 10_000)).toBe(0);
    counter.add('ana', 10_000);

    expect(counter.retryAfter('ana', 20_000)).toBe(40);
  });

  it('lets the key back in when the oldest hit leaves the window', () => {
    const counter = new WindowCounter(2, MINUTE);
    counter.add('ana', 0);
    counter.add('ana', 30_000);

    expect(counter.retryAfter('ana', MINUTE)).toBe(0);
    counter.add('ana', MINUTE);
    expect(counter.retryAfter('ana', MINUTE)).toBe(30);
  });

  it('counts each key on its own', () => {
    const counter = new WindowCounter(1, MINUTE);
    counter.add('ana', 0);

    expect(counter.retryAfter('ana', 1)).toBeGreaterThan(0);
    expect(counter.retryAfter('rui', 1)).toBe(0);
  });

  it('never blocks with a limit of 0', () => {
    const counter = new WindowCounter(0, MINUTE);
    for (let i = 0; i < 50; i += 1) counter.add('ana', i);

    expect(counter.retryAfter('ana', 50)).toBe(0);
  });
});
