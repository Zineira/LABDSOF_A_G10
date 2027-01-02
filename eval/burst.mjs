// Quantos pares ainda são pontuados pela IA quando chegam todos ao mesmo tempo (EV-02).
//
//   node eval/burst.mjs        precisa do worker compilado e do Ollama com o modelo
//
// Em produção o worker pontua ao mesmo tempo todos os candidatos de um evento
// (`MatchingService.handle`), e cada pedido desiste ao fim de OLLAMA_TIMEOUT_MS. A avaliação
// em run.mjs faz um pedido de cada vez, por isso não mostra este efeito.
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { env } from 'node:process';
import { percentile } from './metrics.mjs';

const here = (path) => new URL(path, import.meta.url);
const worker = (path) => import(here(`../code/apps/worker/dist/${path}`).href);
const { toEntry } = await worker('matching/projection.js');
const { isCandidate } = await worker('matching/candidates.js');
const { RuleScorer } = await worker('matching/scoring.js');
const { AiScorer } = await worker('matching/ai-scorer.js');
const { OllamaService } = await worker('ollama/ollama.service.js');

const REPEATS = 3;
const WINDOW_DAYS = 14;
const entries = (name, type) =>
  readFileSync(here(`dataset/${name}`), 'utf8').trim().split('\n')
    .map((line) => toEntry({ type, ...JSON.parse(line) }));
const founds = entries('found-items.jsonl', 'FoundItemRegistered');
const events = entries('lost-reports.jsonl', 'LostItemReported')
  .map((lost) => founds.filter((found) => isCandidate(lost, found, WINDOW_DAYS)).map((found) => [lost, found]))
  .filter((pairs) => pairs.length > 0);
const sizes = events.map((pairs) => pairs.length);

const config = { get: (key, fallback) => env[key] ?? fallback };
const ollama = new OllamaService(config);
const scorer = new AiScorer(ollama, new RuleScorer(WINDOW_DAYS));
const biggest = events.toSorted((a, b) => b.length - a.length);

await scorer.score(...events[0][0]).catch(() => undefined); // carrega o modelo
const results = [];
for (const size of [1, 2, 4, 6, 8, 12, 20, Math.max(...sizes)]) {
  let answered = 0;
  const ms = [];
  for (let i = 0; i < REPEATS; i++) {
    const usable = biggest.filter((pairs) => pairs.length >= size);
    const burst = usable[i % usable.length].slice(0, size);
    const start = performance.now();
    const scores = await Promise.allSettled(burst.map((pair) => scorer.score(...pair)));
    ms.push(Math.round(performance.now() - start));
    answered += scores.filter(({ status }) => status === 'fulfilled').length;
    // Espera que o modelo acabe o que ficou a meio, para não estragar a medição seguinte.
    await scorer.score(...events[0][0]).catch(() => undefined);
  }
  results.push({ size, answered, total: size * REPEATS, ms });
  console.log(`${size} pares: ${answered}/${size * REPEATS} pela IA, ${ms.join(' / ')} ms`);
}
const report = {
  model: ollama.model,
  timeoutMs: Number(env.OLLAMA_TIMEOUT_MS ?? 30000),
  machine: `${cpus()[0].model}, ${cpus().length} CPUs`,
  candidatesPerLostReport: { p50: percentile(sizes, 50), p90: percentile(sizes, 90), max: Math.max(...sizes) },
  results,
};
console.log(report.candidatesPerLostReport);
writeFileSync(here('results/burst.json'), `${JSON.stringify(report, null, 2)}\n`);
