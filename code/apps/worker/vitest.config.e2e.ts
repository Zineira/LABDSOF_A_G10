import { defineConfig } from 'vitest/config';
import { reportersFor } from './vitest.reports.js';

// Os testes e2e do worker usam a base de dados PostgreSQL real, com o utilizador do
// worker (EN-14). Antes: migrações da api e do worker e prisma/grant-worker-role.mjs.
export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    reporters: reportersFor('integration'),
  },
});
