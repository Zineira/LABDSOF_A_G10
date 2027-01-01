import { ConfigService } from '@nestjs/config';
import { metrics } from '../metrics/metrics.js';
import { OllamaService } from './ollama.service.js';
import { JsonSchema } from './schema.js';

const SCHEMA: JsonSchema = {
  type: 'object',
  properties: { kind: { type: 'string', enum: ['lost', 'found'] } },
  required: ['kind'],
};

describe('OllamaService metrics', () => {
  const fetch = vi.fn();
  let ollama: OllamaService;

  beforeEach(() => {
    metrics.resetMetrics();
    vi.stubGlobal('fetch', fetch);
    fetch.mockReset();
    ollama = new OllamaService({
      get: (_key: string, fallback: unknown) => fallback,
    } as unknown as ConfigService);
  });

  afterEach(() => vi.unstubAllGlobals());

  function answer(body: object, status = 200) {
    return new Response(JSON.stringify(body), { status });
  }

  async function calls(outcome: string) {
    return (await metrics.metrics()).includes(
      `llm_requests_total{outcome="${outcome}"} 1`,
    );
  }

  it('counts a call that the model answers', async () => {
    fetch.mockResolvedValue(
      answer({ message: { content: '{"kind":"lost"}' } }),
    );

    await expect(ollama.generateJson('s', 'u', SCHEMA)).resolves.toEqual({
      kind: 'lost',
    });
    expect(await calls('success')).toBe(true);
    expect(await metrics.metrics()).toContain(
      'llm_request_duration_seconds_count{outcome="success"} 1',
    );
  });

  it('counts an error and still throws it, so the worker falls back', async () => {
    fetch.mockResolvedValue(answer({}, 500));

    await expect(ollama.generateJson('s', 'u', SCHEMA)).rejects.toThrow('500');
    expect(await calls('error')).toBe(true);
  });

  it('counts an answer outside the schema as an error', async () => {
    fetch.mockResolvedValue(
      answer({ message: { content: '{"kind":"stolen"}' } }),
    );

    await expect(ollama.generateJson('s', 'u', SCHEMA)).rejects.toThrow(
      'fora do esquema',
    );
    expect(await calls('error')).toBe(true);
  });

  it('counts a call that runs out of time as a timeout', async () => {
    fetch.mockRejectedValue(new DOMException('too slow', 'TimeoutError'));

    await expect(ollama.generateJson('s', 'u', SCHEMA)).rejects.toThrow();
    expect(await calls('timeout')).toBe(true);
  });

  it('shows whether the model is available when the metrics are read', async () => {
    fetch.mockResolvedValue(answer({ models: [{ name: 'qwen2.5:3b' }] }));
    expect(await metrics.metrics()).toContain('llm_available 1');

    fetch.mockRejectedValue(new Error('ECONNREFUSED'));
    expect(await metrics.metrics()).toContain('llm_available 0');
  });
});

describe('OllamaService warm-up (#223)', () => {
  const fetch = vi.fn();
  let ollama: OllamaService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', fetch);
    fetch.mockReset();
    ollama = new OllamaService({
      get: (key: string, fallback: unknown) =>
        key === 'OLLAMA_KEEP_ALIVE' ? '24h' : fallback,
    } as unknown as ConfigService);
  });

  afterEach(() => {
    ollama.onApplicationShutdown();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('tries again until the model is loaded', async () => {
    fetch
      .mockRejectedValueOnce(new Error('ECONNREFUSED'))
      // O Ollama já responde, mas ainda não descarregou o modelo.
      .mockResolvedValueOnce(new Response('{}', { status: 404 }))
      .mockResolvedValueOnce(new Response('{}'));

    ollama.onApplicationBootstrap();
    expect(ollama.warmingUp).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(ollama.warmingUp).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(ollama.warmingUp).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('asks Ollama to keep the model for the configured time', async () => {
    fetch.mockResolvedValue(new Response('{}'));
    ollama.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);

    const [, init] = fetch.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(init.body)).toMatchObject({ keep_alive: '24h' });
  });

  it('stops trying when the worker shuts down', async () => {
    fetch.mockRejectedValue(new Error('ECONNREFUSED'));
    ollama.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(0);
    ollama.onApplicationShutdown();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['up', ['qwen2.5:3b'], ['qwen2.5:3b']],
    ['cold', ['qwen2.5:3b'], []],
    ['down', [], []],
  ])('is "%s" with %j downloaded and %j in memory', async (status, tags, ps) => {
    const list = (names: string[]) =>
      new Response(JSON.stringify({ models: names.map((name) => ({ name })) }));
    fetch.mockImplementation((url: string) =>
      Promise.resolve(list(url.endsWith('/api/ps') ? ps : tags)),
    );

    expect(await ollama.status()).toBe(status);
  });
});
