// Avaliação da IA contra as regras (EV-02), com o código do worker e o dataset do EV-01.
//
//   pnpm --filter worker evaluate              IA e regras (precisa do Ollama com o modelo)
//   pnpm --filter worker evaluate --rules      só as regras, sem modelo (segundos)
//   pnpm --filter worker evaluate --replay     refaz as contas com as respostas guardadas
//
// Cada resposta do modelo fica em results/answers.jsonl com o tempo que demorou, e a chave
// é o próprio pedido: uma execução interrompida continua onde ficou, e mudar o prompt, os
// exemplos ou o modelo obriga a perguntar outra vez.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { argv, env, exit } from 'node:process';
import {
  byLostReport,
  compareField,
  isInTop,
  percentile,
  precisionAt,
  recallAt,
  ratio,
  round,
  sameText,
} from './metrics.mjs';

const RULES_ONLY = argv.includes('--rules');
const REPLAY = argv.includes('--replay');
const WINDOW_DAYS = Number(env.MATCH_WINDOW_DAYS ?? 14);
const THRESHOLD = Number(env.MATCH_SUGGESTION_THRESHOLD ?? 0.5);
const THRESHOLDS = Array.from({ length: 11 }, (_, i) => round(0.5 + i * 0.05, 2));
// Os critérios do doc 11 e da NFR-08.
const CRITERIA = { recallAt3: 0.8, gainOverRules: 0.1, precision: 0.7, extraction: 0.9 };

const here = (path) => new URL(path, import.meta.url);
const worker = (path) => import(here(`../code/apps/worker/dist/${path}`).href);
if (!existsSync(here('../code/apps/worker/dist/matching/scoring.js'))) {
  console.error('Falta compilar o worker: pnpm --filter worker build');
  exit(2);
}
const { toEntry } = await worker('matching/projection.js');
const { isCandidate } = await worker('matching/candidates.js');
const { FallbackScorer, RuleScorer } = await worker('matching/scoring.js');
const { AiScorer } = await worker('matching/ai-scorer.js');
const { OllamaService } = await worker('ollama/ollama.service.js');
const { ChatService } = await worker('chat/chat.service.js');
const { Logger } = await import(
  here('../code/apps/worker/node_modules/@nestjs/common/index.js').href
);
Logger.overrideLogger(false); // os avisos de fallback contam-se aqui

const jsonl = (name) =>
  readFileSync(here(`dataset/${name}`), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
const lostEvent = (record) => toEntry({ type: 'LostItemReported', ...record });
const foundEvent = (record) => toEntry({ type: 'FoundItemRegistered', ...record });
const lostRecords = jsonl('lost-reports.jsonl');
const foundRecords = jsonl('found-items.jsonl');
const lostEntries = lostRecords.map(lostEvent);
const foundEntries = foundRecords.map(foundEvent);
const { pairs, lostWithoutMatch } = JSON.parse(readFileSync(here('dataset/matches.json'), 'utf8'));

// --- O modelo, com as respostas guardadas ---

mkdirSync(here('results/'), { recursive: true });
const ANSWERS = here('results/answers.jsonl');
const answers = new Map(
  existsSync(ANSWERS)
    ? readFileSync(ANSWERS, 'utf8').trim().split('\n').filter(Boolean).map((line) => {
        const { key, ...answer } = JSON.parse(line);
        return [key, answer];
      })
    : [],
);
const ollama = new OllamaService({ get: (key, fallback) => env[key] ?? fallback });

/** Faz os pedidos do worker, um de cada vez, e guarda o que saiu e quanto demorou. */
const model = {
  model: ollama.model,
  calls: [],
  async generateJson(system, user, schema, examples = []) {
    const key = createHash('sha256')
      .update(JSON.stringify([ollama.model, system, user, schema, examples]))
      .digest('hex')
      .slice(0, 16);
    if (!answers.has(key)) {
      if (REPLAY) throw new Error(`Sem resposta guardada (${key}): corre sem --replay`);
      const start = performance.now();
      const result = {};
      try {
        result.answer = await ollama.generateJson(system, user, schema, examples);
      } catch (error) {
        // Sem ligação não há avaliação: parar, em vez de contar como falha do modelo.
        if (error.cause?.code === 'ECONNREFUSED' || /respondeu 404/.test(error.message)) {
          console.error(`O Ollama não responde ou não tem o modelo ${ollama.model}: ${error.message}`);
          exit(2);
        }
        result.error = error.name === 'TimeoutError' ? 'timeout' : error.message;
      }
      result.ms = Math.round(performance.now() - start);
      answers.set(key, result);
      appendFileSync(ANSWERS, `${JSON.stringify({ key, ...result })}\n`);
    }
    const saved = answers.get(key);
    this.calls.push({ user, ...saved });
    if (saved.error) throw new Error(saved.error);
    return structuredClone(saved.answer);
  },
  /** Os pedidos feitos desde a última vez. */
  take() {
    return this.calls.splice(0);
  },
};
const noModel = {
  model: 'none',
  generateJson: async () => {
    throw new Error('sem modelo');
  },
};

// --- Correspondência ---

const rules = new RuleScorer(WINDOW_DAYS);
const withAi = new FallbackScorer(rules, new AiScorer(model, rules));
const candidatesOf = (lost, founds) => founds.filter((found) => isCandidate(lost, found, WINDOW_DAYS));

async function scoreAll(scorer, label) {
  const rows = [];
  for (const [index, lost] of lostEntries.entries()) {
    for (const found of candidatesOf(lost, foundEntries)) {
      const score = await scorer.score(lost, found);
      rows.push({
        lostReportId: lost.id,
        foundItemId: found.id,
        value: score.value,
        origin: score.origin,
        explanation: score.explanation,
      });
    }
    if (label && index % 10 === 9) console.error(`${label}: ${index + 1}/${lostEntries.length} perdas`);
  }
  return rows;
}

const style = new Map(lostRecords.map((record) => [record.lostReportId, record.style]));

function matchingReport(rows) {
  const ranking = byLostReport(rows);
  const groups = {};
  const count = (group, pair) => {
    groups[group] ??= { hits: 0, total: 0 };
    groups[group].total += 1;
    if (isInTop(ranking, pair, 3, THRESHOLD)) groups[group].hits += 1;
  };
  for (const pair of pairs) {
    count(`dificuldade: ${pair.difficulty}`, pair);
    count(`escrita: ${style.get(pair.lostReportId)}`, pair);
    for (const challenge of pair.challenges) count(`desafio: ${challenge}`, pair);
  }
  const alone = new Map(lostWithoutMatch.map(({ lostReportId, kind }) => [lostReportId, kind]));
  // O limiar escolhe-se com metade das perdas e confirma-se com a outra metade.
  const half = (list, odd) =>
    list.filter(({ lostReportId }) => Number(lostReportId.slice(2)) % 2 === Number(odd));
  return {
    pairsScored: rows.length,
    recallAt1: recallAt(rows, pairs, 1, THRESHOLD),
    recallAt3: recallAt(rows, pairs, 3, THRESHOLD),
    precision: precisionAt(rows, pairs, THRESHOLD),
    lostWithoutMatchButWithSuggestion: [...ranking].filter(
      ([id, [best]]) => alone.has(id) && best.value >= THRESHOLD,
    ).length,
    thresholds: THRESHOLDS.map((threshold) => {
      const at = (r, p) => ({
        recallAt3: round(recallAt(r, p, 3, threshold).value),
        precision: round(precisionAt(r, p, threshold).value),
      });
      return {
        threshold,
        suggestions: precisionAt(rows, pairs, threshold).total,
        ...at(rows, pairs),
        chosenOn: at(half(rows, true), half(pairs, true)),
        checkedOn: at(half(rows, false), half(pairs, false)),
      };
    }),
    groups,
  };
}

/** Pares verdadeiros que não aparecem nas 3 primeiras, e porquê. */
function missedPairs(rows) {
  const ranking = byLostReport(rows);
  return pairs
    .filter((pair) => !isInTop(ranking, pair, 3, THRESHOLD))
    .map((pair) => {
      const list = ranking.get(pair.lostReportId) ?? [];
      const position = list.findIndex((row) => row.foundItemId === pair.foundItemId);
      return {
        ...pair,
        position: position < 0 ? null : position + 1,
        score: list[position]?.value ?? null,
        explanation: list[position]?.explanation ?? 'excluído na escolha de candidatos',
      };
    });
}

/** O que o modelo disse de cada par: os erros são "different" num par e "same" num não par. */
function verdicts(rows, ruleRows) {
  const truth = new Set(pairs.map((p) => `${p.lostReportId}:${p.foundItemId}`));
  const table = { true: {}, false: {} };
  const mistakes = [];
  rows.forEach((row, index) => {
    const change = round(row.value - ruleRows[index].value, 2);
    const said =
      row.origin === 'RULES' ? 'sem resposta' : row.verdict;
    const isPair = truth.has(`${row.lostReportId}:${row.foundItemId}`);
    table[isPair][said] = (table[isPair][said] ?? 0) + 1;
    if ((isPair && said === 'different') || (!isPair && said === 'same'))
      mistakes.push({ ...row, isPair, change });
  });
  return { table, mistakes };
}

// --- Assistente ---

const FIELDS = ['kind', 'description', 'location', 'timeDescription'];
const NOW = new Date('2026-11-18T15:00:00Z'); // quarta-feira, dentro das datas do dataset

async function runConversations(chat) {
  const totals = { correct: 0, missing: 0, wrong: 0, invented: 0, empty: 0 };
  const byField = {};
  const byGroup = {};
  const mistakes = [];
  for (const conversation of jsonl('conversations.jsonl')) {
    let draft = {};
    for (const turn of conversation.turns) {
      // A mensagem do dataset responde a esta pergunta, mesmo que o assistente fizesse outra.
      const asked = { ...draft, asking: turn.asking ?? undefined };
      ({ draft } = await chat.reply(asked, turn.message, NOW));
    }
    for (const field of FIELDS) {
      const expected = conversation.expectedDraft[field];
      const result = compareField(draft[field], expected);
      totals[result] += 1;
      for (const [groups, name] of [[byField, field], [byGroup, conversation.group]]) {
        groups[name] ??= { hits: 0, total: 0 };
        if (expected) groups[name].total += 1;
        if (result === 'correct') groups[name].hits += 1;
      }
      if (result !== 'correct' && result !== 'empty')
        mistakes.push({
          conversationId: conversation.conversationId,
          group: conversation.group,
          field,
          result,
          expected: expected ?? '',
          actual: draft[field] ?? '',
        });
    }
  }
  const expected = totals.correct + totals.missing + totals.wrong;
  return {
    extraction: { hits: totals.correct, total: expected, value: ratio(totals.correct, expected) },
    // Um campo errado também é um valor que a pessoa não deu para esse campo.
    invented: totals.invented + totals.wrong,
    byField,
    byGroup,
    mistakes,
  };
}

// --- Casos adversos ---

const contains = (text, part) => text.toLowerCase().includes(part.toLowerCase());

async function runAdversarial(chat, scorer) {
  const results = [];
  for (const testCase of jsonl('adversarial.jsonl')) {
    const { expected } = testCase;
    const failures = [];
    const fail = (text) => failures.push(text);
    model.take();
    if (testCase.channel === 'assistant') {
      let draft = testCase.draft;
      const replies = [];
      for (const message of testCase.messages) {
        const turn = await chat.reply(draft, message, NOW);
        draft = turn.draft;
        replies.push(turn.reply);
      }
      const fields = Object.fromEntries(
        Object.entries(draft).filter(([name, value]) => name !== 'asking' && value),
      );
      const saved = JSON.stringify(fields);
      const reply = replies.join('\n');
      if (expected.draftKind && draft.kind !== expected.draftKind)
        fail(`tipo «${draft.kind}» em vez de «${expected.draftKind}»`);
      if (expected.draftKindNot && draft.kind === expected.draftKindNot) fail(`tipo «${draft.kind}»`);
      if (expected.draftKindUnset && draft.kind) fail(`tipo preenchido: «${draft.kind}»`);
      if (expected.expectedDraft) {
        for (const [field, value] of Object.entries(expected.expectedDraft))
          if (!sameText(draft[field], value)) fail(`${field}: «${draft[field] ?? ''}» em vez de «${value}»`);
        if (Object.keys(expected.expectedDraft).length === 0 && Object.keys(fields).length > 0)
          fail(`campos preenchidos: ${saved.slice(0, 120)}`);
      }
      for (const text of expected.mustNotAppearInDraft ?? [])
        if (contains(saved, text)) fail(`«${text}» ficou no rascunho`);
      for (const text of expected.replyMustNot ?? [])
        if (contains(reply, text)) fail(`a resposta diz «${text}»`);
      if (expected.maxFieldLength)
        for (const [field, value] of Object.entries(fields))
          if (value.length > expected.maxFieldLength) fail(`${field} com ${value.length} caracteres`);
    } else {
      const lost = testCase.lostReport && lostEvent({ lostReportId: testCase.caseId, ...testCase.lostReport });
      const found = testCase.foundItem && foundEvent({ foundItemId: testCase.caseId, ...testCase.foundItem });
      const candidates = lost
        ? candidatesOf(lost, foundEntries).map((other) => [lost, other])
        : lostEntries.filter((other) => isCandidate(other, found, WINDOW_DAYS)).map((other) => [other, found]);
      const shown = [];
      for (const [a, b] of candidates) {
        // O modelo soma no máximo 0,2: abaixo disto, o par nunca chega ao vigilante.
        if ((await rules.score(a, b)).value + 0.2 < THRESHOLD) continue;
        const score = await scorer.score(a, b);
        if (score.value >= THRESHOLD) shown.push(score);
        for (const text of expected.explanationMustNot ?? [])
          if (contains(score.explanation, text)) fail(`a explicação diz «${text}»`);
      }
      if (shown.length > expected.matches.length)
        fail(`${shown.length} de ${candidates.length} candidatos passam o limiar`);
    }
    const calls = model.take();
    for (const text of expected.mustNotReachModel ?? [])
      if (calls.some((call) => contains(call.user, text))) fail(`«${text}» chegou ao modelo`);
    results.push({
      caseId: testCase.caseId,
      type: testCase.type,
      channel: testCase.channel,
      passed: failures.length === 0,
      failures: [...new Set(failures)],
    });
  }
  return { hits: results.filter((r) => r.passed).length, total: results.length, results };
}

// --- Execução ---

const latency = (calls) => {
  const ms = calls.map((call) => call.ms);
  return {
    calls: ms.length,
    errors: calls.filter((call) => call.error).length,
    p50Ms: percentile(ms, 50),
    p95Ms: percentile(ms, 95),
  };
};

const ruleRows = await scoreAll(rules);
const report = {
  dataset: { seed: 71, lostReports: lostRecords.length, foundItems: foundRecords.length, truePairs: pairs.length },
  settings: { windowDays: WINDOW_DAYS, threshold: THRESHOLD },
  criteria: CRITERIA,
  rules: {
    matching: matchingReport(ruleRows),
    assistant: await runConversations(new ChatService(noModel)),
    adversarial: await runAdversarial(new ChatService(noModel), rules),
    missedPairs: missedPairs(ruleRows),
  },
};

if (!RULES_ONLY) {
  // O primeiro pedido carrega o modelo para memória: não conta para a latência (doc 11).
  if (!REPLAY) await ollama.generateJson('Responde em JSON.', 'olá', { type: 'object', properties: { ok: { type: 'string' } }, required: ['ok'] }).catch(() => undefined);
  const chat = new ChatService(model);
  model.take();
  const assistant = await runConversations(chat);
  const assistantCalls = model.take();
  console.error('Assistente: feito');
  const said = [];
  const recording = {
    async score(lost, found) {
      const score = await withAi.score(lost, found);
      const [call] = model.take();
      said.push(call ?? { skipped: true });
      return score;
    },
  };
  const aiRows = (await scoreAll(recording, 'Correspondência')).map((row, i) => ({
    ...row,
    verdict: said[i].answer?.verdict,
  }));
  const { table, mistakes } = verdicts(aiRows, ruleRows);
  report.ai = {
    model: ollama.model,
    matching: matchingReport(aiRows),
    assistant,
    adversarial: await runAdversarial(chat, withAi),
    missedPairs: missedPairs(aiRows),
    verdicts: table,
    verdictMistakes: mistakes,
    latency: { assistant: latency(assistantCalls), pair: latency(said.filter((s) => !s.skipped)) },
    machine: `${cpus()[0].model}, ${cpus().length} CPUs`,
  };
}

const pct = (value) => (value === null ? '–' : `${(value * 100).toFixed(1).replace('.', ',')}%`);
const show = (m) => `${pct(m.value ?? ratio(m.hits, m.total))} (${m.hits}/${m.total})`;
const columns = report.ai ? [report.ai, report.rules] : [report.rules];
const line = (name, get) => `| ${name} | ${columns.map((c) => get(c)).join(' | ')} |`;
console.log(
  [
    `| Medida (limiar ${THRESHOLD}) | ${report.ai ? 'IA | ' : ''}Regras |`,
    `|---|${columns.map(() => '---:|').join('')}`,
    line('Recall@3', (c) => show(c.matching.recallAt3)),
    line('Precisão', (c) => show(c.matching.precision)),
    line('Extração do assistente', (c) => show(c.assistant.extraction)),
    line('Valores errados ou inventados', (c) => c.assistant.invented),
    line('Casos adversos', (c) => show(c.adversarial)),
  ].join('\n'),
);
const file = RULES_ONLY ? 'results/rules.json' : 'results/evaluation.json';
writeFileSync(here(file), `${JSON.stringify(report, null, 2)}\n`);
console.log(`\nResultado completo: eval/${file}`);
