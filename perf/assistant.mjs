// Mede quanto demora o assistente a responder, com o modelo a sério (EV-06, NFR-04, #223).
// Uma conversa de cada vez, com as conversas sintéticas de eval/dataset/conversations.jsonl:
//
//   node perf/assistant.mjs
//   WORKER_URL=http://... CONVERSATIONS=10 node perf/assistant.mjs
//
// Fala com o /chat do worker, sem passar pela api: não precisa de login, não gasta os
// limites contra abuso (US-23) e não grava nada na base de dados. O tempo da api por cima
// disto é de milissegundos.
//
// No fim escreve o p50, o p95 e o máximo, e guarda-os em perf/results/<data>-assistant.json.
// As mensagens a que o modelo respondeu contam à parte: são essas que dizem se o NFR-04 se
// cumpre. Se o modelo não estiver na memória, mede na mesma, mas avisa.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';

const WORKER_URL = process.env.WORKER_URL || 'http://localhost:3002';
const LIMIT_MS = 15000;

const conversations = readFileSync(
  new URL('../eval/dataset/conversations.jsonl', import.meta.url),
  'utf8',
)
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line))
  .slice(0, Number(process.env.CONVERSATIONS) || undefined);

async function health() {
  const res = await fetch(`${WORKER_URL}/health`);
  if (!res.ok) throw new Error(`O worker respondeu ${res.status}`);
  return res.json();
}

function summary(samples) {
  const sorted = samples.map(({ ms }) => ms).sort((a, b) => a - b);
  const at = (p) => sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] ?? null;
  return { messages: sorted.length, p50: at(0.5), p95: at(0.95), max: at(1) };
}

const before = await health().catch((error) => {
  console.error(`Não foi possível falar com o worker em ${WORKER_URL}: ${error.message}`);
  process.exit(1);
});
if (before.llm !== 'up') {
  console.warn(`Atenção: o modelo não está pronto (llm: ${before.llm}). Estes tempos não contam para o NFR-04.`);
}

const samples = [];
for (const [index, { conversationId, turns }] of conversations.entries()) {
  let draft = {};
  for (const { message } of turns) {
    const start = performance.now();
    const res = await fetch(`${WORKER_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, draft }),
    });
    if (!res.ok) throw new Error(`${conversationId}: o worker respondeu ${res.status}`);
    const turn = await res.json();
    const ms = Math.round(performance.now() - start);
    const kind = turn.aiFailed ? 'failed' : turn.usedAi ? 'model' : 'rules';
    samples.push({ conversationId, asked: draft.asking ?? null, kind, ms });
    draft = turn.draft;
    if (turn.complete) break;
  }
  console.log(`${index + 1}/${conversations.length} conversas`);
}

const of = (kind) => summary(samples.filter((sample) => sample.kind === kind));
const result = {
  date: new Date().toISOString(),
  model: before.model,
  llm: before.llm,
  // De quem corre o script. Se o worker estiver noutra máquina, não é o CPU do modelo.
  cpu: `${cpus()[0]?.model.trim()} (${cpus().length} threads)`,
  conversations: conversations.length,
  all: summary(samples),
  model_answered: of('model'),
  rules_only: of('rules'),
  model_failed: of('failed'),
  samples,
};

const row = (name, { messages, p50, p95, max }) =>
  console.log(
    messages
      ? `${name.padEnd(28)} ${String(messages).padStart(4)} mensagens  p50 ${p50} ms  p95 ${p95} ms  máx. ${max} ms`
      : `${name.padEnd(28)}    0 mensagens`,
  );
console.log('');
row('Todas', result.all);
row('O modelo respondeu', result.model_answered);
row('Só regras, sem modelo', result.rules_only);
row('O modelo falhou', result.model_failed);
if (result.model_answered.messages) {
  const ok = result.model_answered.p95 <= LIMIT_MS;
  console.log(`\nNFR-04 (p95 ≤ ${LIMIT_MS} ms, com o modelo): ${ok ? 'OK' : 'FALHA'}`);
} else {
  console.log('\nO modelo nunca respondeu: isto não mede o NFR-04.');
}

const stamp = result.date.slice(0, 16).replace(/[T:]/g, '-');
const file = new URL(`results/${stamp}-assistant.json`, import.meta.url);
mkdirSync(new URL('results/', import.meta.url), { recursive: true });
writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
console.log(`Guardado em perf/results/${stamp}-assistant.json`);
