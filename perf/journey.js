// Teste de carga da jornada principal (EV-06, NFR-04). Corre com o k6:
//
//   k6 run perf/journey.js                          # 20 utilizadores durante 2 min (NFR-04)
//   k6 run -e SCENARIO=capacity perf/journey.js     # sobe até 100, para ver onde parte
//   k6 run -e API_URL=https://... -e WEB_URL=https://... perf/journey.js
//
// Entra com o login simulado (MOCK_LOGIN_ENABLED=true na api), como o membro de teste.
// Para ver onde está o gargalo, correr através do perf/metrics.mjs (ver o doc).
//
// Os limites do NFR-04 são thresholds: o k6 termina com erro se algum falhar.
// O resumo fica em perf/results/ (ver docs/sprint-b/09-desempenho-e-escalabilidade.md).

import { check, group, sleep } from 'k6';
import http from 'k6/http';

const API_URL = __ENV.API_URL || 'http://localhost:3001';
const WEB_URL = __ENV.WEB_URL || 'http://localhost:3000';
const SCENARIO = __ENV.SCENARIO || 'nfr';

const scenarios = {
  // O que o NFR-04 pede: 20 utilizadores em simultâneo.
  nfr: {
    executor: 'constant-vus',
    vus: 20,
    duration: __ENV.DURATION || '2m',
  },
  // Para o relatório dizer até quantos utilizadores o ambiente aguenta.
  capacity: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '1m', target: 20 },
      { duration: '1m', target: 50 },
      { duration: '1m', target: 100 },
      { duration: '30s', target: 0 },
    ],
  },
};

export const options = {
  scenarios: { [SCENARIO]: scenarios[SCENARIO] },
  thresholds: {
    // Endpoints síncronos da api e páginas da web: p95 ≤ 500 ms.
    'http_req_duration{kind:sync}': ['p(95)<500'],
    // Cada resposta do assistente: p95 ≤ 5 s.
    'http_req_duration{kind:assistant}': ['p(95)<5000'],
    // Os erros também contam: uma resposta rápida com erro não é desempenho.
    http_req_failed: ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

// O membro de teste da migração dos utilizadores (US-01).
const MEMBER_ID = __ENV.MEMBER_ID || '00000000-0000-4000-8000-000000000001';

// Cookie da sessão na web (lib/session.ts).
const SESSION_COOKIE = 'lf_session';

/** Entra uma vez, antes da carga: todos os utilizadores virtuais usam a mesma sessão. */
export function setup() {
  const res = http.post(
    `${API_URL}/auth/mock-login`,
    JSON.stringify({ userId: MEMBER_ID }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  if (res.status !== 200) {
    throw new Error(
      `O login simulado respondeu ${res.status}: a api precisa de MOCK_LOGIN_ENABLED=true`,
    );
  }
  return { token: res.json('token') };
}

let headers;
let json;
const sync = (name) => ({ headers, tags: { kind: 'sync', name } });

// Dados sintéticos, sem dados pessoais (como o dataset do EV-01).
const OBJECTS = [
  'Mochila azul com um portátil',
  'Chaves com um porta-chaves vermelho',
  'Garrafa de água metálica cinzenta',
  'Casaco preto com capuz',
  'Calculadora científica',
];

export default function ({ token }) {
  if (!headers) {
    headers = { Authorization: `Bearer ${token}` };
    json = { headers: { ...headers, 'Content-Type': 'application/json' } };
  }
  // As páginas da web leem a sessão do cookie, como no browser. O k6 limpa os cookies
  // a cada iteração, por isso volta a pô-lo sempre.
  http.cookieJar().set(WEB_URL, SESSION_COOKIE, token);
  const object = OBJECTS[Math.floor(Math.random() * OBJECTS.length)];

  group('formulário', () => {
    const home = http.get(`${WEB_URL}/`, sync('GET /'));
    check(home, {
      'página inicial 200': (r) => r.status === 200 && !r.url.endsWith('/login'),
    });

    const created = http.post(
      `${API_URL}/lost-items`,
      JSON.stringify({ description: `${object} (teste de carga)` }),
      { ...json, tags: sync('POST /lost-items').tags },
    );
    check(created, { 'perda gravada 201': (r) => r.status === 201 });
    if (created.status === 201) {
      const read = http.get(
        `${API_URL}/lost-items/${created.json('id')}`,
        sync('GET /lost-items/:id'),
      );
      check(read, { 'perda lida 200': (r) => r.status === 200 });
    }
  });

  sleep(1 + Math.random() * 2);

  group('assistente', () => {
    // Duas mensagens de uma conversa: o objeto e depois o local.
    let draft = {};
    for (const message of [`Perdi uma ${object.toLowerCase()}`, 'Foi no bar do edifício B']) {
      const res = http.post(
        `${API_URL}/chat`,
        JSON.stringify({ message, draft }),
        { ...json, tags: { kind: 'assistant', name: 'POST /chat' } },
      );
      check(res, { 'assistente respondeu 2xx': (r) => r.status >= 200 && r.status < 300 });
      if (res.status >= 300) break;
      draft = res.json('draft') || {};
      sleep(2 + Math.random() * 3); // a pessoa a escrever
    }
  });

  sleep(1 + Math.random() * 2);

  group('notificações', () => {
    // O contador do cabeçalho é pedido em cada página; a lista quando a pessoa a abre.
    const count = http.get(
      `${API_URL}/me/notifications/unread-count`,
      sync('GET /me/notifications/unread-count'),
    );
    check(count, { 'contador 200': (r) => r.status === 200 });

    const page = http.get(`${WEB_URL}/notifications`, sync('GET /notifications'));
    check(page, {
      'página das notificações 200': (r) => r.status === 200 && !r.url.endsWith('/login'),
    });

    const list = http.get(`${API_URL}/me/notifications`, sync('GET /me/notifications'));
    check(list, { 'notificações 200': (r) => r.status === 200 });
  });

  sleep(1 + Math.random() * 2);
}

export function handleSummary(data) {
  // Sem o token da sessão, que vem do setup().
  delete data.setup_data;
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const file = `perf/results/${stamp}-${SCENARIO}.json`;
  return {
    [file]: JSON.stringify(data, null, 2),
    stdout: textSummary(data, file),
  };
}

/** Resumo curto: o p95 de cada tipo de pedido, contra os limites do NFR-04. */
function textSummary(data, file) {
  const lines = [`Cenário: ${SCENARIO} · resumo completo em ${file}`, ''];
  for (const [name, metric] of Object.entries(data.metrics)) {
    if (name.startsWith('http_req_duration{') && metric.thresholds) {
      const p95 = metric.values['p(95)'];
      const ok = Object.values(metric.thresholds).every((t) => t.ok);
      lines.push(`${name}: p95 = ${Math.round(p95)} ms ${ok ? 'OK' : 'FALHA'}`);
    }
  }
  const failed = data.metrics.http_req_failed.values.rate;
  lines.push(`pedidos com erro: ${(failed * 100).toFixed(2)} %`);
  lines.push(`pedidos por segundo: ${data.metrics.http_reqs.values.rate.toFixed(1)}`);
  return lines.join('\n') + '\n';
}
