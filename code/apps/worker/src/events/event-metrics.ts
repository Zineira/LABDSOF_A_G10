import { Counter, Gauge, Histogram } from 'prom-client';
import { metrics } from '../metrics/metrics.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.
//
// Métricas dos eventos no RabbitMQ (EN-06, NFR-06): o que se publica, o que se
// trata, o tamanho das filas e da dead-letter queue, e se há ligação ao broker.
// As labels levam o tipo do evento e o nome da fila, nunca IDs (T-13).

/** Como acabou uma entrega: tratada, enviada para retry ou para a dead-letter queue. */
export type DeliveryOutcome = 'success' | 'retry' | 'dead_letter';

const published = new Counter({
  name: 'events_published_total',
  help: 'Eventos enviados ao broker, por tipo e resultado',
  labelNames: ['type', 'outcome'] as const,
  registers: [metrics],
});

const consumed = new Counter({
  name: 'events_consumed_total',
  help: 'Entregas tratadas por cada fila, por resultado',
  labelNames: ['queue', 'outcome'] as const,
  registers: [metrics],
});

const handlerDuration = new Histogram({
  name: 'event_handler_duration_seconds',
  help: 'Tempo de cada entrega, do handler ao ack, em segundos',
  labelNames: ['queue', 'outcome'] as const,
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
  registers: [metrics],
});

/** Conta um envio ao broker, confirmado ou não. */
export function recordPublish(type: string, ok: boolean) {
  published.inc({ type, outcome: ok ? 'success' : 'error' });
}

/** Conta uma entrega e o tempo que demorou. */
export function recordDelivery(
  queue: string,
  outcome: DeliveryOutcome,
  seconds: number,
) {
  consumed.inc({ queue, outcome });
  handlerDuration.observe({ queue, outcome }, seconds);
}

/** Mensagens à espera numa fila e na sua dead-letter queue. */
export type QueueSize = {
  queue: string;
  messages: number;
  deadLetters: number;
};

/** O que as métricas perguntam ao broker em cada leitura do /metrics. */
export type BrokerStats = {
  connected(): boolean;
  /** Só as filas que se conseguiram ler; sem ligação, nenhuma. */
  queueSizes(): Promise<QueueSize[]>;
};

let stats: BrokerStats | undefined;

/** Diz onde ler o estado do broker; quem o chama é o RabbitMqEventBus. */
export function watchBroker(source: BrokerStats) {
  stats = source;
}

new Gauge({
  name: 'event_broker_connected',
  help: '1 se há ligação ao broker, 0 se não há (os eventos esperam no outbox)',
  registers: [metrics],
  collect() {
    this.set(stats?.connected() ? 1 : 0);
  },
});

// Os tamanhos leem-se uma vez por leitura do /metrics: a fila principal pede-os
// ao broker e a dead-letter queue usa a mesma resposta. Isto depende da ordem: o
// prom-client começa os collect pela ordem em que os gauges foram registados, e o da
// fila principal guarda a leitura antes do primeiro await. Por isso tem de ficar
// antes do da dead-letter queue.
let reading: Promise<QueueSize[]> = Promise.resolve([]);

new Gauge({
  name: 'event_queue_messages',
  help: 'Mensagens à espera em cada fila deste serviço',
  labelNames: ['queue'] as const,
  registers: [metrics],
  async collect() {
    reading = stats?.connected() ? stats.queueSizes() : Promise.resolve([]);
    // Sem ligação, as filas deixam de aparecer em vez de ficarem com um valor antigo.
    this.reset();
    for (const { queue, messages } of await reading)
      this.set({ queue }, messages);
  },
});

new Gauge({
  name: 'event_dead_letter_messages',
  help: 'Mensagens na dead-letter queue de cada fila deste serviço',
  labelNames: ['queue'] as const,
  registers: [metrics],
  async collect() {
    this.reset();
    for (const { queue, deadLetters } of await reading)
      this.set({ queue }, deadLetters);
  },
});
