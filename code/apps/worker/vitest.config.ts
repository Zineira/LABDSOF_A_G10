import { defineConfig } from 'vitest/config';
import { reportersFor } from './vitest.reports.js';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['src/**/*.spec.ts'],
    reporters: reportersFor('unit'),
  },
});
