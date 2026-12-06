// Seed da jornada (EN-16): põe a jornada a meio, para desenvolvimento e para a demo.
//
//   pnpm --filter api seed                                        (fora do Docker, com o code/.env)
//   docker compose run --rm migrate pnpm --filter api seed        (com o docker compose)
//
// Corre os ficheiros desta pasta pela ordem da jornada (um por fatia, 01-f1, 02-f2, ...).
// Quem acrescenta tabelas acrescenta os dados da sua história no ficheiro da fatia, ou
// um ficheiro novo com o número do passo. Os utilizadores de teste (um por papel) e os
// balcões já vêm das migrações.
//
// Só dados sintéticos e IDs fixos, com ON CONFLICT DO NOTHING: pode correr várias vezes.
// Nunca corre sozinho: não está nas migrações, no deploy nem no CI, e recusa com
// NODE_ENV=production.

import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

if (process.env.NODE_ENV === 'production') {
  console.error('O seed da jornada não corre com NODE_ENV=production.');
  process.exit(1);
}

const dir = new URL('./', import.meta.url);
const files = readdirSync(dir)
  .filter((name) => /^\d{2}-.+\.sql$/.test(name))
  .sort();
const sql = files
  .map((name) => readFileSync(new URL(name, dir), 'utf8'))
  .join('\n');

// O CLI do Prisma da api, com o mesmo node: funciona igual em Linux, macOS e Windows.
const prisma = createRequire(import.meta.url).resolve('prisma/build/index.js');
const result = spawnSync(
  process.execPath,
  [prisma, 'db', 'execute', '--stdin'],
  {
    input: `BEGIN;\n${sql}\nCOMMIT;\n`,
    stdio: ['pipe', 'inherit', 'inherit'],
  },
);
if (result.status !== 0) {
  console.error('O seed da jornada falhou.', result.error ?? '');
  process.exit(result.status ?? 1);
}

console.log(`Seed da jornada: ${files.join(', ')}`);
console.log(`
  Membro      membro@lostfound.local (Marta): duas perdas
  Vigilante   vigilante@lostfound.local (Rosa): dois objetos em custódia
  Sugestões   uma por decidir (garrafa, OBJ-DEMG7A) e uma validada (chaves, OBJ-DEMK3C)
  Caso        CASO-DEMQ7K, no balcão Bloco B. A perda e o aviso atualizam-se quando a
              api publicar o evento do outbox.`);
