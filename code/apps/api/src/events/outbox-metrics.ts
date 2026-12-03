import { Gauge } from 'prom-client';
import { metrics } from '../metrics/metrics.js';

// Só na api: os eventos gravados no outbox que ainda não chegaram ao broker
// (EN-06). Cresce quando o broker está em baixo e volta a 0 quando ele volta.

let countPending: (() => Promise<number>) | undefined;

/** Diz como contar os eventos por publicar; quem o chama é o OutboxService. */
export function watchOutbox(count: () => Promise<number>) {
  countPending = count;
}

new Gauge({
  name: 'outbox_pending_events',
  help: 'Eventos no outbox à espera de serem publicados no broker',
  registers: [metrics],
  async collect() {
    // Sem base de dados, fica NaN (sem valor) em vez de 0, que diria que não há
    // nada à espera; o /health já mostra a falha.
    try {
      this.set(countPending ? await countPending() : NaN);
    } catch {
      this.set(NaN);
    }
  },
});
