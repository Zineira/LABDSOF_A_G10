import { Counter, Gauge, Histogram } from 'prom-client';
import { metrics } from '../metrics/metrics.js';

// Métricas do modelo de linguagem (EN-06): as chamadas, o tempo de cada uma e
// a disponibilidade do modelo, um dos SLIs da NFR-06.

export type LlmOutcome = 'success' | 'error' | 'timeout';

const llmRequests = new Counter({
  name: 'llm_requests_total',
  help: 'Chamadas ao modelo de linguagem, por resultado',
  labelNames: ['outcome'] as const,
  registers: [metrics],
});

const llmDuration = new Histogram({
  name: 'llm_request_duration_seconds',
  help: 'Tempo das chamadas ao modelo de linguagem, em segundos',
  labelNames: ['outcome'] as const,
  // Até 60 s, acima do timeout por omissão (OLLAMA_TIMEOUT_MS, 30 s).
  buckets: [0.5, 1, 2, 5, 10, 20, 30, 60],
  registers: [metrics],
});

/** Conta uma chamada ao modelo e o tempo que demorou. */
export function recordLlmCall(outcome: LlmOutcome, seconds: number) {
  llmRequests.inc({ outcome });
  llmDuration.observe({ outcome }, seconds);
}

let isAvailable: () => Promise<boolean> = async () => false;

/** Diz como saber se o modelo está pronto; é perguntado em cada leitura do /metrics. */
export function watchLlmAvailability(check: () => Promise<boolean>) {
  isAvailable = check;
}

new Gauge({
  name: 'llm_available',
  help: '1 se o modelo está pronto a responder, 0 se não está (modo degradado)',
  registers: [metrics],
  async collect() {
    this.set((await isAvailable()) ? 1 : 0);
  },
});
