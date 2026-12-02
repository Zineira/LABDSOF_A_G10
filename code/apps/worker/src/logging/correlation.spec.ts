import {
  getCorrelationId,
  resolveCorrelationId,
  runWithCorrelationId,
} from './correlation.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

describe('correlation', () => {
  it('keeps a valid id received from outside', () => {
    expect(resolveCorrelationId('abc-123')).toBe('abc-123');
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['too long', 'a'.repeat(65)],
    ['with a line break', 'abc\n{"level":"error"}'],
    ['with spaces', 'abc 123'],
    ['repeated', ['abc', 'def']],
  ])('creates a new id when the one received is %s', (_, received) => {
    expect(resolveCorrelationId(received)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('gives the id to everything the function calls, also after an await', async () => {
    const seen = await runWithCorrelationId('abc-123', async () => {
      await new Promise((resolve) => setTimeout(resolve, 1));
      return getCorrelationId();
    });

    expect(seen).toBe('abc-123');
    expect(getCorrelationId()).toBeUndefined();
  });
});
