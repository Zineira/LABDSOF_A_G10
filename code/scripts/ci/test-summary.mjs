// Resumo dos testes e da cobertura em Markdown, para a página da execução no CI (EV-12).
// Lê o que o Vitest deixa em apps/*/test-results e apps/api/coverage quando corre com
// CI=true. Uso, a partir de code/: node scripts/ci/test-summary.mjs [pasta]
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { argv } from 'node:process';

const TARGET = 70; // NFR-07
const root = argv[2] ?? '.';
const TYPES = ['Unitários', 'Integração', 'Contrato', 'E2E (jornada pela api)'];

const readJson = (path) =>
  existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;

/** O tipo do teste, como no plano de testes (docs/sprint-b/07-plano-de-testes.md). */
function typeOf(suite, file) {
  const name = basename(file.replaceAll('\\', '/'));
  if (name.includes('contract')) return 'Contrato';
  if (name.startsWith('journey.')) return 'E2E (jornada pela api)';
  return suite === 'unit' ? 'Unitários' : 'Integração';
}

const rows = new Map();
const missing = [];
const failures = [];

// A web só tem testes unitários (EN-23).
const SUITES = {
  api: ['unit', 'integration'],
  web: ['unit'],
  worker: ['unit', 'integration'],
};

for (const [app, suites] of Object.entries(SUITES)) {
  for (const suite of suites) {
    const report = readJson(
      join(root, 'apps', app, 'test-results', `${suite}.json`),
    );
    if (!report) {
      missing.push(`${app} (${suite === 'unit' ? 'unitários' : 'integração'})`);
      continue;
    }
    for (const file of report.testResults) {
      const type = typeOf(suite, file.name);
      const key = `${type}|${app}`;
      const row = rows.get(key) ?? {
        type,
        app,
        files: 0,
        passed: 0,
        failed: 0,
        skipped: 0,
      };
      row.files += 1;
      for (const test of file.assertionResults) {
        if (test.status === 'passed') row.passed += 1;
        else if (test.status === 'failed') {
          row.failed += 1;
          failures.push(`${app}: ${test.fullName}`);
        } else row.skipped += 1;
      }
      // Um ficheiro pode falhar sem nenhum teste falhado (no beforeAll ou no afterAll).
      if (
        file.status === 'failed' &&
        !file.assertionResults.some((test) => test.status === 'failed')
      ) {
        row.failed += 1;
        failures.push(
          `${app}: ${basename(file.name.replaceAll('\\', '/'))} falhou fora dos testes (preparação ou limpeza)`,
        );
      }
      rows.set(key, row);
    }
  }
}

const lines = [
  '## Testes',
  '',
  '| Tipo | Aplicação | Ficheiros | Passaram | Falharam | Não correram |',
  '|---|---|---:|---:|---:|---:|',
];
const sorted = [...rows.values()].sort(
  (a, b) =>
    TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || a.app.localeCompare(b.app),
);
for (const r of sorted)
  lines.push(
    `| ${r.type} | ${r.app} | ${r.files} | ${r.passed} | ${r.failed} | ${r.skipped} |`,
  );
const sum = (field) => sorted.reduce((total, row) => total + row[field], 0);
lines.push(
  `| **Total** | | **${sum('files')}** | **${sum('passed')}** | **${sum('failed')}** | **${sum('skipped')}** |`,
);
if (missing.length)
  lines.push('', `**Sem resultados:** ${missing.join(', ')}.`);
if (failures.length)
  lines.push(
    '',
    '**Falharam:**',
    '',
    ...failures.map((name) => `- ${name.replaceAll('\n', ' ')}`),
  );

lines.push('', '## Cobertura das regras de negócio da api', '');
const coverage = readJson(
  join(root, 'apps/api/coverage/coverage-summary.json'),
);
if (!coverage) lines.push('Sem relatório de cobertura nesta execução.');
else {
  const { total, ...files } = coverage;
  const modules = new Map();
  for (const [path, data] of Object.entries(files)) {
    const name = path.replaceAll('\\', '/').split('/src/').at(-1).split('/')[0];
    const module = modules.get(name) ?? { lines: [0, 0], branches: [0, 0] };
    for (const metric of ['lines', 'branches']) {
      module[metric][0] += data[metric].covered;
      module[metric][1] += data[metric].total;
    }
    modules.set(name, module);
  }
  const pct = ([covered, all]) =>
    all ? `${((100 * covered) / all).toFixed(1)}%` : '–';
  const verdict = total.lines.pct >= TARGET ? 'cumprido' : 'por cumprir';
  lines.push(
    `**${total.lines.pct}% das linhas** (alvo da NFR-07: ${TARGET}%, ${verdict}) e ${total.branches.pct}% dos ramos.`,
  );
  if (missing.some((name) => name.startsWith('api')))
    lines.push(
      '',
      'Conta só com os testes que correram: faltam resultados da api.',
    );
  lines.push('', '| Módulo | Linhas | Ramos |', '|---|---:|---:|');
  for (const [name, module] of [...modules].sort(([a], [b]) =>
    a.localeCompare(b),
  ))
    lines.push(`| ${name} | ${pct(module.lines)} | ${pct(module.branches)} |`);
}

console.log(lines.join('\n'));
