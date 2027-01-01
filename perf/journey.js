// Teste de carga da jornada principal (EV-06, NFR-04). Corre com o k6:
//
//   k6 run perf/journey.js                          # 20 utilizadores durante 2 min (NFR-04)
//   k6 run -e SCENARIO=capacity perf/journey.js     # sobe até 100, para ver onde parte
//   k6 run -e VUS=1 perf/journey.js                 # outro número de utilizadores
//   k6 run -e API_URL=https://... -e WEB_URL=https://... perf/journey.js
//
// Entra com o login simulado (MOCK_LOGIN_ENABLED=true na api), como o membro e como o
// vigilante de teste. Para ver onde está o gargalo, correr através do perf/metrics.mjs
// (ver o doc).
//
// Os limites do NFR-04 são thresholds: o k6 termina com erro se algum falhar. Um deles é
// o tempo do registo do objeto até a sugestão aparecer na fila do vigilante.
// O resumo fica em perf/results/ (ver docs/sprint-b/09-desempenho-e-escalabilidade.md).

import { check, group, sleep } from 'k6';
import http from 'k6/http';
import { Trend } from 'k6/metrics';

const API_URL = __ENV.API_URL || 'http://localhost:3001';
const WEB_URL = __ENV.WEB_URL || 'http://localhost:3000';
const SCENARIO = __ENV.SCENARIO || 'nfr';
// Só para o cenário `nfr`: o NFR-04 pede 20, outros valores mostram onde o assistente parte.
const VUS = Number(__ENV.VUS || 20);
const RUN = SCENARIO === 'nfr' && VUS !== 20 ? `nfr-${VUS}vu` : SCENARIO;

const scenarios = {
  // O que o NFR-04 pede: 20 utilizadores em simultâneo.
  nfr: {
    executor: 'constant-vus',
    vus: VUS,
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
    // Do registo do objeto até a sugestão estar gravada e na fila: p95 ≤ 60 s.
    match_suggestion_duration: ['p(95)<60000'],
    // Os erros também contam: uma resposta rápida com erro não é desempenho.
    http_req_failed: ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

// O membro e o vigilante de teste da migração dos utilizadores (US-01).
const MEMBER_ID = __ENV.MEMBER_ID || '00000000-0000-4000-8000-000000000001';
const GUARD_ID = __ENV.GUARD_ID || '00000000-0000-4000-8000-000000000011';

// Cookie da sessão na web (lib/session.ts).
const SESSION_COOKIE = 'lf_session';

// Quanto tempo o vigilante espera pela sugestão, e de quanto em quanto tempo vê a fila.
const SUGGESTION_TIMEOUT_S = Number(__ENV.SUGGESTION_TIMEOUT_S || 120);
const SUGGESTION_POLL_S = 2;

// Do registo do objeto até a sugestão aparecer na fila do vigilante (NFR-04).
const suggestionTime = new Trend('match_suggestion_duration', true);

function login(userId) {
  const res = http.post(
    `${API_URL}/auth/mock-login`,
    JSON.stringify({ userId }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  if (res.status !== 200) {
    throw new Error(
      `O login simulado respondeu ${res.status}: a api precisa de MOCK_LOGIN_ENABLED=true`,
    );
  }
  return res.json('token');
}

/** Entra uma vez, antes da carga: todos os utilizadores virtuais usam as mesmas sessões. */
export function setup() {
  return { token: login(MEMBER_ID), guardToken: login(GUARD_ID) };
}

let headers;
let json;
let guardHeaders;
let guardJson;
const sync = (name) => ({ headers, tags: { kind: 'sync', name } });
const guardSync = (name) => ({ headers: guardHeaders, tags: { kind: 'sync', name } });

// Dados sintéticos, sem dados pessoais (como o dataset do EV-01), com a categoria que o
// vigilante escolhe ao registar o objeto (migração das categorias, EN-12).
const OBJECTS = [
  { description: 'Mochila azul com um portátil', category: 'outros' },
  { description: 'Chaves com um porta-chaves vermelho', category: 'chaves' },
  { description: 'Garrafa de água metálica cinzenta', category: 'garrafas' },
  { description: 'Casaco preto com capuz', category: 'roupa' },
  { description: 'Calculadora científica', category: 'outros' },
];

// Salas do catálogo de espaços (simulador da US-30), em vários edifícios.
const ROOMS = ['B201', 'E101', 'F202', 'G101', 'H201', 'I101', 'J-BAR'];

const HOUR_MS = 60 * 60 * 1000;

export default function ({ token, guardToken }) {
  if (!headers) {
    headers = { Authorization: `Bearer ${token}` };
    json = { headers: { ...headers, 'Content-Type': 'application/json' } };
    guardHeaders = { Authorization: `Bearer ${guardToken}` };
    guardJson = { headers: { ...guardHeaders, 'Content-Type': 'application/json' } };
  }
  // As páginas da web leem a sessão do cookie, como no browser. O k6 limpa os cookies
  // a cada iteração, por isso volta a pô-lo sempre.
  http.cookieJar().set(WEB_URL, SESSION_COOKIE, token);
  const { description, category } = OBJECTS[Math.floor(Math.random() * OBJECTS.length)];
  const object = description;
  const room = ROOMS[Math.floor(Math.random() * ROOMS.length)];
  // Uma marca só deste par, para a sugestão certa ser a mais provável da fila.
  const tag = `ref${__VU}x${__ITER}`;
  const now = Date.now();
  let lostReportId;
  let caseCode;

  group('formulário', () => {
    const home = http.get(`${WEB_URL}/`, sync('GET /'));
    check(home, {
      'página inicial 200': (r) => r.status === 200 && !r.url.endsWith('/login'),
    });

    // O que o formulário pede (US-31): o objeto, o local e o intervalo de tempo.
    const created = http.post(
      `${API_URL}/lost-items`,
      JSON.stringify({
        description: `${object} ${tag} (teste de carga)`,
        locations: [room],
        lostFrom: new Date(now - 3 * HOUR_MS).toISOString(),
        lostTo: new Date(now - HOUR_MS).toISOString(),
      }),
      { ...json, tags: sync('POST /lost-items').tags },
    );
    check(created, { 'perda gravada 201': (r) => r.status === 201 });
    if (created.status === 201) {
      lostReportId = created.json('id');
      const read = http.get(`${API_URL}/lost-items/${lostReportId}`, sync('GET /lost-items/:id'));
      check(read, { 'perda lida 200': (r) => r.status === 200 });
    }
  });

  sleep(1 + Math.random() * 2);

  group('portaria', () => {
    if (!lostReportId) return;
    // O vigilante regista o objeto entregue na portaria (US-08), na mesma sala.
    const start = Date.now();
    const found = http.post(
      `${API_URL}/found-items`,
      JSON.stringify({
        category,
        description: `${object} ${tag}`,
        location: room,
        foundAt: new Date(now - 2 * HOUR_MS).toISOString(),
        dropOffPointId: 'bloco-b',
        privateDetails: { marks: 'teste de carga' },
      }),
      { ...guardJson, tags: guardSync('POST /found-items').tags },
    );
    check(found, { 'objeto gravado 201': (r) => r.status === 201 });
    if (found.status !== 201) return;
    const foundItemId = found.json('id');

    // O inventário da portaria (US-26), como o vigilante o vê depois de registar.
    const inventory = http.get(`${API_URL}/found-items`, guardSync('GET /found-items'));
    check(inventory, { 'inventário 200': (r) => r.status === 200 });

    // A correspondência corre no worker (US-12, US-13): o vigilante vê a fila até a
    // sugestão deste par aparecer. O tempo conta desde o registo do objeto.
    let suggestion;
    while (!suggestion && Date.now() - start < SUGGESTION_TIMEOUT_S * 1000) {
      sleep(SUGGESTION_POLL_S);
      const queue = http.get(`${API_URL}/match-suggestions`, guardSync('GET /match-suggestions'));
      if (queue.status !== 200) continue;
      suggestion = queue
        .json()
        .find((s) => s.lostReport.id === lostReportId && s.foundItem.id === foundItemId);
    }
    // Sem sugestão a tempo, conta o tempo máximo: um par perdido também pesa no p95.
    suggestionTime.add(Date.now() - start);
    check(suggestion, { 'sugestão na fila': (s) => s !== undefined });
    if (!suggestion) return;

    // O vigilante valida a sugestão (US-14): sai da fila e avisa a dona da perda (US-17).
    const validated = http.post(
      `${API_URL}/match-suggestions/${suggestion.id}/validate`,
      null,
      guardSync('POST /match-suggestions/:id/validate'),
    );
    check(validated, { 'sugestão validada 200': (r) => r.status === 200 });
    if (validated.status === 200) caseCode = validated.json('caseCode');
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

  group('balcão', () => {
    if (!caseCode) return;
    // A dona vem ao balcão com o código do aviso: o vigilante abre o caso (US-20),
    // aprova a posse (US-21) e regista a entrega (US-24).
    const opened = http.get(`${API_URL}/cases/${caseCode}`, guardSync('GET /cases/:caseCode'));
    check(opened, { 'caso aberto 200': (r) => r.status === 200 });

    const approved = http.post(
      `${API_URL}/desk-confirmations`,
      JSON.stringify({ caseCode, result: 'APPROVED', identityCheck: 'ISEP_CARD' }),
      { ...guardJson, tags: guardSync('POST /desk-confirmations').tags },
    );
    check(approved, { 'posse aprovada 201': (r) => r.status === 201 });
    if (approved.status !== 201) return;

    const handedOver = http.post(
      `${API_URL}/desk-confirmations/${approved.json('id')}/handover`,
      null,
      guardSync('POST /desk-confirmations/:id/handover'),
    );
    check(handedOver, { 'entrega registada 201': (r) => r.status === 201 });
  });

  sleep(1 + Math.random() * 2);
}

export function handleSummary(data) {
  // Sem o token da sessão, que vem do setup().
  delete data.setup_data;
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const file = `perf/results/${stamp}-${RUN}.json`;
  return {
    [file]: JSON.stringify(data, null, 2),
    stdout: textSummary(data, file),
  };
}

/** Resumo curto: o p95 de cada tipo de pedido, contra os limites do NFR-04. */
function textSummary(data, file) {
  const lines = [`Cenário: ${RUN} · resumo completo em ${file}`, ''];
  for (const [name, metric] of Object.entries(data.metrics)) {
    if (name.startsWith('http_req_duration{') && metric.thresholds) {
      const p95 = metric.values['p(95)'];
      const ok = Object.values(metric.thresholds).every((t) => t.ok);
      lines.push(`${name}: p95 = ${Math.round(p95)} ms ${ok ? 'OK' : 'FALHA'}`);
    }
  }
  const suggestion = data.metrics.match_suggestion_duration;
  if (suggestion) {
    const ok = Object.values(suggestion.thresholds).every((t) => t.ok);
    const p95 = (suggestion.values['p(95)'] / 1000).toFixed(1);
    lines.push(`registo até à sugestão: p95 = ${p95} s ${ok ? 'OK' : 'FALHA'}`);
  }
  const failed = data.metrics.http_req_failed.values.rate;
  lines.push(`pedidos com erro: ${(failed * 100).toFixed(2)} %`);
  lines.push(`pedidos por segundo: ${data.metrics.http_reqs.values.rate.toFixed(1)}`);
  return lines.join('\n') + '\n';
}
