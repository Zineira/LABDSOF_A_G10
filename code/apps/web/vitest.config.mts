import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { reportersFor } from "./vitest.reports.mjs";

// Testes das páginas sem browser: a página corre no servidor e o teste lê o HTML (EN-23).
// A jornada no browser fica para os E2E (EN-22).
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    include: ["{app,lib}/**/*.spec.{ts,tsx}"],
    reporters: reportersFor("unit"),
  },
});
