import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  LlmOutcome,
  recordLlmCall,
  watchLlmAvailability,
} from './llm-metrics.js';
import { JsonSchema, matchesSchema } from './schema.js';

type OllamaChatResponse = { message: { content: string } };
type OllamaModelsResponse = { models: { name: string }[] };

/**
 * `cold`: descarregado, mas fora da memória. A resposta seguinte espera que ele carregue.
 */
export type ModelStatus = 'up' | 'cold' | 'down';

/** Pergunta e resposta de exemplo: os modelos pequenos imitam-nas melhor do que seguem regras. */
export type Example = { input: string; output: object };

// Entre tentativas de carregar o modelo no arranque: o Ollama pode ainda não responder, ou
// ainda estar a descarregar o modelo.
const WARM_UP_RETRY_MS = 10_000;
// Sem GPU, carregar o modelo pode passar de um minuto.
const WARM_UP_TIMEOUT_MS = 5 * 60_000;

@Injectable()
export class OllamaService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(OllamaService.name);
  readonly model: string;
  private readonly url: string;
  private readonly timeoutMs: number;
  // Mantém o modelo em memória entre mensagens. Vai em cada pedido e, por isso, vale mais
  // do que a variável com o mesmo nome no container do Ollama.
  private readonly keepAlive: string;
  private retry?: NodeJS.Timeout;
  private stopped = false;
  /** O worker arrancou e o modelo ainda não está na memória. */
  warmingUp = false;

  constructor(config: ConfigService) {
    this.url = config.get('OLLAMA_URL', 'http://localhost:11434');
    this.model = config.get('OLLAMA_MODEL', 'qwen2.5:3b');
    this.timeoutMs = Number(config.get('OLLAMA_TIMEOUT_MS', 30000));
    this.keepAlive = config.get('OLLAMA_KEEP_ALIVE', '30m');
    watchLlmAvailability(() => this.isReady());
  }

  // Carrega o modelo no arranque, para a primeira mensagem não esperar. O worker não espera
  // por ele: até lá, funciona em modo degradado.
  onApplicationBootstrap() {
    this.warmingUp = true;
    void this.warmUp();
  }

  onApplicationShutdown() {
    this.stopped = true;
    clearTimeout(this.retry);
  }

  /** Pede ao Ollama que carregue o modelo e tenta outra vez até conseguir (#223). */
  private async warmUp(): Promise<void> {
    const start = performance.now();
    try {
      const res = await fetch(`${this.url}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: this.model, keep_alive: this.keepAlive }),
        signal: AbortSignal.timeout(WARM_UP_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`Ollama respondeu ${res.status}`);
      await res.arrayBuffer();
      this.warmingUp = false;
      const seconds = Math.round((performance.now() - start) / 1000);
      this.logger.log(`Modelo ${this.model} carregado em ${seconds} s`);
    } catch {
      if (this.stopped) return;
      this.retry = setTimeout(() => void this.warmUp(), WARM_UP_RETRY_MS);
      this.retry.unref();
    }
  }

  /** Pede ao modelo uma resposta em JSON que siga o esquema dado. Falha se não seguir. */
  async generateJson<T>(
    system: string,
    user: string,
    schema: JsonSchema,
    examples: Example[] = [],
  ): Promise<T> {
    // Todas as chamadas ao modelo passam por aqui: é aqui que se contam (EN-06).
    const start = performance.now();
    let outcome: LlmOutcome = 'success';
    try {
      return await this.chat<T>(system, user, schema, examples);
    } catch (error) {
      outcome = (error as Error).name === 'TimeoutError' ? 'timeout' : 'error';
      throw error;
    } finally {
      recordLlmCall(outcome, (performance.now() - start) / 1000);
    }
  }

  private async chat<T>(
    system: string,
    user: string,
    schema: JsonSchema,
    examples: Example[],
  ): Promise<T> {
    const res = await fetch(`${this.url}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'system', content: system },
          ...examples.flatMap(({ input, output }) => [
            { role: 'user', content: input },
            { role: 'assistant', content: JSON.stringify(output) },
          ]),
          { role: 'user', content: user },
        ],
        format: schema,
        stream: false,
        keep_alive: this.keepAlive,
        options: { temperature: 0 },
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) {
      throw new Error(`Ollama respondeu ${res.status}`);
    }
    const body = (await res.json()) as OllamaChatResponse;
    const answer: unknown = JSON.parse(body.message.content);
    if (!matchesSchema(answer, schema)) {
      throw new Error('Resposta do modelo fora do esquema');
    }
    return answer as T;
  }

  /** O Ollama responde e já tem o modelo descarregado. */
  isReady(): Promise<boolean> {
    return this.has('/api/tags');
  }

  /** `up` só com o modelo já na memória, pronto a responder. */
  async status(): Promise<ModelStatus> {
    if (!(await this.isReady())) return 'down';
    return (await this.has('/api/ps')) ? 'up' : 'cold';
  }

  /** O modelo está nesta lista do Ollama: os descarregados ou os que estão na memória. */
  private async has(path: '/api/tags' | '/api/ps'): Promise<boolean> {
    try {
      const res = await fetch(`${this.url}${path}`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) {
        return false;
      }
      const { models } = (await res.json()) as OllamaModelsResponse;
      return models.some(
        ({ name }) => name === this.model || name === `${this.model}:latest`,
      );
    } catch {
      return false;
    }
  }
}
