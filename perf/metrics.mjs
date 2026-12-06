// Mostra onde está o gargalo durante um teste de carga (EV-06, NFR-04), a partir das
// métricas da api e do worker (EN-06). Corre o k6 e, ao mesmo tempo, lê o /metrics
// de cada serviço a cada 5 s:
//
//   node perf/metrics.mjs -- k6 run perf/journey.js
//   API_METRICS=http://... WORKER_METRICS=http://... node perf/metrics.mjs -- k6 run ...
//
// No fim escreve um resumo por serviço (CPU, memória, event loop, filas, tempo de cada
// rota no servidor) e guarda-o em perf/results/<data>-metrics.json. Diz também quantas
// leituras falharam, para um /metrics em baixo não passar por "filas a 0".

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SERVICES = {
  api: process.env.API_METRICS || 'http://localhost:3001/metrics',
  worker: process.env.WORKER_METRICS || 'http://localhost:3002/metrics',
};
const INTERVAL_MS = 5000;

/** Lê o texto do Prometheus: uma lista de { name, labels, value }. */
export function parse(text) {
  const samples = [];
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^([a-zA-Z_:][\w:]*)(?:\{(.*)\})?\s+(\S+)/);
    if (!match) continue;
    const labels = {};
    for (const [, key, value] of (match[2] ?? '').matchAll(/(\w+)="((?:[^"\\]|\\.)*)"/g)) {
      labels[key] = value;
    }
    samples.push({ name: match[1], labels, value: Number(match[3]) });
  }
  return samples;
}

/** As métricas de um serviço, ou `{ error }` se a leitura falhar. */
async function scrape(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { error: `HTTP ${res.status}` };
    return parse(await res.text());
  } catch (error) {
    return { error: error.cause?.code ?? error.name ?? String(error) };
  }
}

/** Quantas leituras correram bem e quantas falharam, com o motivo da primeira falha. */
export function scrapeStats(snapshots) {
  const failed = snapshots.filter((s) => !Array.isArray(s));
  return {
    total: snapshots.length,
    failed: failed.length,
    firstError: failed[0]?.error ?? null,
  };
}

const sum = (samples, name, filter = () => true) =>
  samples
    .filter((s) => s.name === name && filter(s.labels))
    .reduce((total, s) => total + s.value, 0);

/** Em milissegundos; `null` acima do último bucket ou sem pedidos. */
const toMs = (seconds) =>
  seconds === null || seconds === Infinity ? null : Math.round(seconds * 1000);

const max = (values) => (values.length ? Math.max(...values) : null);

/**
 * Limite de cima do bucket onde cai o quantil `q` de um histograma, entre duas leituras.
 * Não interpola: com os buckets do prom-client, "p95 ≤ 50 ms" é o que se sabe ao certo.
 */
export function quantile(q, before, after, name, filter) {
  const buckets = new Map();
  for (const s of after) {
    if (s.name !== `${name}_bucket` || !filter(s.labels)) continue;
    const le = s.labels.le === '+Inf' ? Infinity : Number(s.labels.le);
    buckets.set(le, (buckets.get(le) ?? 0) + s.value);
  }
  for (const s of before ?? []) {
    if (s.name !== `${name}_bucket` || !filter(s.labels)) continue;
    const le = s.labels.le === '+Inf' ? Infinity : Number(s.labels.le);
    if (buckets.has(le)) buckets.set(le, buckets.get(le) - s.value);
  }
  const sorted = [...buckets.entries()].sort((a, b) => a[0] - b[0]);
  const total = sorted.at(-1)?.[1] ?? 0;
  if (!total) return null;
  return sorted.find(([, count]) => count >= q * total)[0];
}

/** Resumo de um serviço entre a primeira e a última leitura. */
export function summarize(snapshots, seconds) {
  const ok = snapshots.filter(Array.isArray);
  if (ok.length < 2) return null;
  const [first, last] = [ok[0], ok.at(-1)];
  const delta = (name, filter) => sum(last, name, filter) - sum(first, name, filter);

  const routes = new Set(
    last
      .filter((s) => s.name === 'http_requests_total')
      .map((s) => `${s.labels.method} ${s.labels.route}`),
  );
  const perRoute = [];
  for (const key of routes) {
    const [method, route] = key.split(' ');
    const filter = (l) => l.method === method && l.route === route;
    const count = delta('http_requests_total', filter);
    if (!count) continue;
    const time = delta('http_request_duration_seconds_sum', filter);
    perRoute.push({
      route: key,
      requests: count,
      errors5xx: delta('http_requests_total', (l) => filter(l) && l.status.startsWith('5')),
      avgMs: Math.round((time / count) * 1000),
      p95Ms: toMs(quantile(0.95, first, last, 'http_request_duration_seconds', filter)),
      // Parte do tempo total do serviço passado nesta rota: aponta para o gargalo.
      busySeconds: Number(time.toFixed(1)),
    });
  }
  perRoute.sort((a, b) => b.busySeconds - a.busySeconds);

  // `null` se o serviço não tiver a métrica (por exemplo, o outbox no worker).
  const gauge = (name, filter) =>
    last.some((s) => s.name === name) ? max(ok.map((s) => sum(s, name, filter))) : null;
  const llmCalls = delta('llm_requests_total');
  return {
    // 1 = um núcleo inteiro ocupado durante o teste.
    cpuCores: Number((delta('process_cpu_seconds_total') / seconds).toFixed(2)),
    maxMemoryMb: Math.round((gauge('process_resident_memory_bytes') ?? 0) / 2 ** 20),
    maxEventLoopP99Ms: Math.round((gauge('nodejs_eventloop_lag_p99_seconds') ?? 0) * 1000),
    maxQueuedEvents: gauge('event_queue_messages'),
    maxDeadLetterEvents: gauge('event_dead_letter_messages'),
    maxOutboxPending: gauge('outbox_pending_events'),
    llm: llmCalls
      ? {
          calls: llmCalls,
          errors: delta('llm_requests_total', (l) => l.outcome !== 'success'),
          p95Ms: toMs(quantile(0.95, first, last, 'llm_request_duration_seconds', () => true)),
          available: ok.at(-1).find((s) => s.name === 'llm_available')?.value ?? null,
        }
      : null,
    routes: perRoute,
  };
}

const p95 = (ms) => (ms === null ? 'acima do último bucket' : `≤ ${ms} ms`);

function print(name, summary, scrapes) {
  if (!summary) {
    console.log(`\n${name}: sem métricas (o /metrics respondeu a ${scrapes.total - scrapes.failed} de ${scrapes.total} leituras: ${scrapes.firstError})`);
    return;
  }
  console.log(`\n${name}: CPU ${summary.cpuCores} núcleos · memória máx. ${summary.maxMemoryMb} MB · event loop p99 máx. ${summary.maxEventLoopP99Ms} ms`);
  if (scrapes.failed) {
    console.log(`  AVISO: ${scrapes.failed} de ${scrapes.total} leituras falharam (${scrapes.firstError}); os valores só contam as que correram bem`);
  }
  if (summary.maxQueuedEvents !== null) {
    console.log(`  filas: máx. ${summary.maxQueuedEvents} à espera, ${summary.maxDeadLetterEvents ?? 0} na dead-letter`);
  }
  if (summary.maxOutboxPending !== null) {
    console.log(`  outbox: máx. ${summary.maxOutboxPending} eventos à espera do broker`);
  }
  if (summary.llm) {
    console.log(`  modelo: ${summary.llm.calls} chamadas, ${summary.llm.errors} falhas, p95 ${p95(summary.llm.p95Ms)}`);
  }
  for (const r of summary.routes) {
    console.log(`  ${r.route}: ${r.requests} pedidos, p95 ${p95(r.p95Ms)}, média ${r.avgMs} ms, ${r.busySeconds} s ocupado${r.errors5xx ? `, ${r.errors5xx} erros 5xx` : ''}`);
  }
}

async function main() {
  const separator = process.argv.indexOf('--');
  const command = separator === -1 ? [] : process.argv.slice(separator + 1);
  if (!command.length) {
    console.error('Uso: node perf/metrics.mjs -- k6 run perf/journey.js');
    process.exit(2);
  }

  const snapshots = Object.fromEntries(Object.keys(SERVICES).map((name) => [name, []]));
  const sample = async () => {
    await Promise.all(
      Object.entries(SERVICES).map(async ([name, url]) => snapshots[name].push(await scrape(url))),
    );
  };

  const start = Date.now();
  await sample();
  const timer = setInterval(sample, INTERVAL_MS);
  const exitCode = await new Promise((resolve) => {
    const child = spawn(command[0], command.slice(1), { stdio: 'inherit' });
    child.on('exit', (code) => resolve(code ?? 1));
    child.on('error', (error) => {
      console.error(error.message);
      resolve(1);
    });
  });
  clearInterval(timer);
  await sample();
  const seconds = (Date.now() - start) / 1000;

  const report = {
    startedAt: new Date(start).toISOString(),
    seconds: Math.round(seconds),
    services: Object.fromEntries(
      Object.entries(snapshots).map(([name, list]) => [name, summarize(list, seconds)]),
    ),
    scrapes: Object.fromEntries(
      Object.entries(snapshots).map(([name, list]) => [name, scrapeStats(list)]),
    ),
  };
  console.log(`\nMétricas dos serviços durante ${report.seconds} s:`);
  for (const [name, summary] of Object.entries(report.services)) {
    print(name, summary, report.scrapes[name]);
  }

  mkdirSync('perf/results', { recursive: true });
  // A hora do fim, como o k6, para os dois ficheiros do mesmo teste ficarem lado a lado.
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const file = `perf/results/${stamp}-metrics.json`;
  writeFileSync(file, JSON.stringify(report, null, 2));
  console.log(`\nResumo das métricas em ${file}`);
  process.exit(exitCode);
}

// Só corre quando é o script chamado, e não quando é importado. O pathToFileURL dá o
// mesmo URL que o import.meta.url no Windows e com espaços ou acentos no caminho.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
