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
