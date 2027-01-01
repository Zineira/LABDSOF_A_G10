// Cobertura das regras de negócio da api (NFR-07: alvo de 70%). Conta as pastas do
// domínio; ficam de fora os controllers e os módulos do NestJS, que só ligam as peças, e
// a infraestrutura (eventos, email, logs, métricas).
export const coverage = {
  provider: 'v8' as const,
  enabled: Boolean(process.env.CI),
  include: [
    'src/{auth,cases,chat,found-items,lost-items,my-data,notifications,privacy,retention,spaces,suggestions}/**/*.ts',
  ],
  exclude: ['**/*.spec.ts', '**/*.module.ts', '**/*.controller.ts'],
  reporter: ['text-summary', 'json-summary', 'html'] as (
    'text-summary' | 'json-summary' | 'html'
  )[],
  // Com um teste a falhar, o relatório continua a sair.
  reportOnFailure: true,
};
