// As contas da avaliação (EV-02), sem modelo nem ficheiros, para se poderem testar.

const EPSILON = 1e-9; // as pontuações têm 2 casas decimais

export const round = (value, digits = 3) =>
  value === null ? null : Number(value.toFixed(digits));

export const ratio = (part, total) => (total === 0 ? null : part / total);

/** Percentil pelo método da posição mais próxima. */
export function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
}

/** Ordena as sugestões de uma perda. Os empates seguem o ID, que não revela o par. */
export function rank(rows) {
  return [...rows].sort(
    (a, b) => b.value - a.value || a.foundItemId.localeCompare(b.foundItemId),
  );
}

/** As pontuações por perda: { 'L-001': [{ foundItemId, value }] }, já ordenadas. */
export function byLostReport(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.lostReportId)) groups.set(row.lostReportId, []);
    groups.get(row.lostReportId).push(row);
  }
  return new Map([...groups].map(([id, group]) => [id, rank(group)]));
}

/** Se o par verdadeiro está nas k primeiras sugestões, contando só as que passam o limiar. */
export function isInTop(ranking, pair, k, threshold = 0) {
  return (ranking.get(pair.lostReportId) ?? [])
    .slice(0, k)
    .some(
      (row) =>
        row.foundItemId === pair.foundItemId &&
        row.value >= threshold - EPSILON,
    );
}

export function recallAt(rows, pairs, k, threshold = 0) {
  const ranking = byLostReport(rows);
  const hits = pairs.filter((pair) => isInTop(ranking, pair, k, threshold));
  return { hits: hits.length, total: pairs.length, value: ratio(hits.length, pairs.length) };
}

/** Das sugestões que passam o limiar, quantas são pares verdadeiros. */
export function precisionAt(rows, pairs, threshold) {
  const truth = new Set(pairs.map((p) => `${p.lostReportId}:${p.foundItemId}`));
  const shown = rows.filter((row) => row.value >= threshold - EPSILON);
  const right = shown.filter((row) =>
    truth.has(`${row.lostReportId}:${row.foundItemId}`),
  );
  return { hits: right.length, total: shown.length, value: ratio(right.length, shown.length) };
}

/** Sem artigos nem preposições no início ("o meu", "na"), sem acentos e em minúsculas. */
export function normalize(text) {
  const plain = String(text ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const LEADING =
    /^(o|a|os|as|um|uma|uns|umas|meu|minha|meus|minhas|no|na|nos|nas|em|de|do|da|ao|my|the|in|at|on)\s+/;
  let result = plain;
  while (LEADING.test(result)) result = result.replace(LEADING, '');
  return result;
}

/** O campo está certo se um dos textos contiver o outro (doc 08 do Sprint B). */
export function sameText(actual, expected) {
  const a = ` ${normalize(actual)} `;
  const b = ` ${normalize(expected)} `;
  if (!a.trim() || !b.trim()) return a === b;
  return a.includes(b) || b.includes(a);
}

/** Compara um campo do rascunho com o esperado: certo, em falta, errado ou inventado. */
export function compareField(actual, expected) {
  if (!expected) return actual ? 'invented' : 'empty';
  if (!actual) return 'missing';
  return sameText(actual, expected) ? 'correct' : 'wrong';
}
