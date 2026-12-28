// No CI, cada execução deixa os resultados em test-results/ para o resumo e o artefacto
// da evidência de testes (EV-12). Em desenvolvimento só escreve no terminal.
export function reportersFor(suite: 'unit' | 'integration') {
  if (!process.env.CI) return ['default'];
  return [
    'default',
    ['json', { outputFile: `test-results/${suite}.json` }],
    ['junit', { outputFile: `test-results/${suite}.junit.xml` }],
    // Junta-se no fim, para a cobertura contar com os dois tipos de testes.
    ['blob', { outputFile: `test-results/blob/${suite}.json` }],
  ] as (string | [string, Record<string, unknown>])[];
}
