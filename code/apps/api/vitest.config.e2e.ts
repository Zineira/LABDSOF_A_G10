import { defineConfig } from 'vitest/config';
import { coverage } from './vitest.coverage.js';
import { reportersFor } from './vitest.reports.js';

// Os testes e2e usam uma base de dados PostgreSQL real (DATABASE_URL).
export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    // Os testes partilham os utilizadores de teste: sem isto, uns gastavam o limite dos
    // outros (US-23). O abuse-limits.e2e-spec.ts liga os que testa.
    env: {
      LIMIT_IP_PER_MINUTE: '0',
      LIMIT_CHAT_PER_MINUTE: '0',
      LIMIT_CHAT_PER_DAY: '0',
      LIMIT_CHAT_CONCURRENT: '0',
      LIMIT_OPEN_LOST_REPORTS: '0',
      LIMIT_DESK_REJECTIONS: '0',
      // A tarefa de retenção não corre sozinha: o retention.e2e-spec.ts chama-a.
      RETENTION_INTERVAL_HOURS: '0',
    },
    reporters: reportersFor('integration'),
    coverage,
  },
});
