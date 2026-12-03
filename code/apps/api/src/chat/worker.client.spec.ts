import { ConfigService } from '@nestjs/config';
import { runWithCorrelationId } from '../logging/correlation.js';
import { WorkerClient } from './worker.client.js';

describe('WorkerClient', () => {
  const fetch = vi.fn();
  const client = new WorkerClient({
    get: (_key: string, fallback: string) => fallback,
  } as unknown as ConfigService);

  beforeEach(() => {
    vi.stubGlobal('fetch', fetch);
    fetch
      .mockReset()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            reply: 'olá',
            draft: {},
            complete: false,
            usedAi: false,
          }),
        ),
      );
  });

  afterEach(() => vi.unstubAllGlobals());

  function sentHeaders(): Record<string, string> {
    return fetch.mock.calls[0][1].headers;
  }

  it('passes the correlation id of the request to the worker', async () => {
    await runWithCorrelationId('abc-123', () => client.chat({}, 'olá'));

    expect(sentHeaders()).toMatchObject({ 'x-correlation-id': 'abc-123' });
  });

  it('sends no correlation id outside a request', async () => {
    await client.chat({}, 'olá');

    expect(sentHeaders()).not.toHaveProperty('x-correlation-id');
  });
});
