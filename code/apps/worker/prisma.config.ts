import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Fora do Docker, as variáveis vêm do .env da pasta code/.
const rootEnv = new URL('../../.env', import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

/**
 * As migrações do worker correm com o utilizador de administração (DATABASE_URL), como
 * as da api, mas guardam o histórico no próprio schema `matching`: assim não se misturam
 * com as da api, que ficam no `public`.
 */
function migrationsUrl(): string | undefined {
  const raw = process.env.MATCHING_MIGRATE_URL ?? process.env.DATABASE_URL;
  if (!raw) return undefined;
  const url = new URL(raw);
  url.searchParams.set('schema', 'matching');
  return url.toString();
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: migrationsUrl(),
  },
});
