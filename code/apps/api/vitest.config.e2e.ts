import { defineConfig } from 'vitest/config';
import { coverage } from './vitest.coverage.js';
import { reportersFor } from './vitest.reports.js';

// Os testes e2e usam uma base de dados PostgreSQL real (DATABASE_URL).
export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    reporters: reportersFor('integration'),
    coverage,
  },
});
