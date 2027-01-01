import {
  collectDefaultMetrics,
  Counter,
  Histogram,
  Registry,
} from 'prom-client';

// Este ficheiro é igual na api e no worker: mudar nos dois.
//
// Métricas no formato do Prometheus, lidas em GET /metrics (EN-06, NFR-06).
// Só valores agregados: as labels levam a rota (/lost-items/:id), nunca IDs (T-13).

/** As métricas deste serviço. */
export const metrics = new Registry();

// CPU, memória, event loop e afins do processo Node.
collectDefaultMetrics({ register: metrics });

const LABELS = ['method', 'route', 'status'] as const;

const httpRequests = new Counter({
  name: 'http_requests_total',
  help: 'Pedidos HTTP respondidos, por método, rota e estado',
  labelNames: LABELS,
  registers: [metrics],
});

const httpDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Tempo de resposta dos pedidos HTTP, em segundos',
  labelNames: LABELS,
  // Inclui 0,5 s e 15 s, os limites do p95 da NFR-04 (endpoints síncronos e assistente).
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 15, 30],
  registers: [metrics],
});

// Um método inventado por um cliente não pode criar séries novas sem fim.
const METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]);

/** Conta um pedido respondido. Sem rota (404, JSON inválido) fica "unmatched". */
export function recordHttpRequest(
  method: string,
  route: string | null,
  status: number,
  seconds: number,
) {
  const labels = {
    method: METHODS.has(method) ? method : 'OTHER',
    route: route ?? 'unmatched',
    status: String(status),
  };
  httpRequests.inc(labels);
  httpDuration.observe(labels, seconds);
}
