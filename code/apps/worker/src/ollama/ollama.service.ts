import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  LlmOutcome,
  recordLlmCall,
  watchLlmAvailability,
} from './llm-metrics.js';
import { JsonSchema, matchesSchema } from './schema.js';

type OllamaChatResponse = { message: { content: string } };
type OllamaTagsResponse = { models: { name: string }[] };

/** Pergunta e resposta de exemplo: os modelos pequenos imitam-nas melhor do que seguem regras. */
export type Example = { input: string; output: object };

// Mantém o modelo em memória entre mensagens: carregá-lo demora vários segundos.
const KEEP_ALIVE = '30m';

@Injectable()
export class OllamaService implements OnApplicationBootstrap {
  readonly model: string;
  private readonly url: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.url = config.get('OLLAMA_URL', 'http://localhost:11434');
    this.model = config.get('OLLAMA_MODEL', 'qwen2.5:3b');
    this.timeoutMs = Number(config.get('OLLAMA_TIMEOUT_MS', 30000));
    watchLlmAvailability(() => this.isReady());
  }

  // Carrega o modelo no arranque, para a primeira mensagem não esperar. Se falhar, não faz mal.
  onApplicationBootstrap() {
    fetch(`${this.url}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: this.model, keep_alive: KEEP_ALIVE }),
    }).catch(() => undefined);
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
        keep_alive: KEEP_ALIVE,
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
  async isReady(): Promise<boolean> {
    try {
      const res = await fetch(`${this.url}/api/tags`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) {
        return false;
      }
      const { models } = (await res.json()) as OllamaTagsResponse;
      return models.some(
        ({ name }) => name === this.model || name === `${this.model}:latest`,
      );
    } catch {
      return false;
    }
  }
}
