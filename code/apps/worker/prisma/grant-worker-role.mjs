// Cria (ou atualiza) o utilizador da base de dados do worker, só com acesso ao schema
// `matching` (EN-14, ADR-004). Corre depois das migrações do worker, com o utilizador de
// administração, no serviço `migrate-worker` do docker compose e no CI.
//
//   DATABASE_URL           utilizador de administração (o mesmo das migrações)
//   MATCHING_DB_USER       nome do utilizador do worker (por defeito matching_worker)
//   MATCHING_DB_PASSWORD   a password dele
//
// Não dá nada no schema `cases`: as tabelas da api não dão permissões ao PUBLIC, por isso
// o worker não as consegue ler. O teste e2e do worker verifica isso.

import pg from 'pg';

const admin = process.env.DATABASE_URL;
const user = process.env.MATCHING_DB_USER ?? 'matching_worker';
const password = process.env.MATCHING_DB_PASSWORD;
if (!admin || !password) {
  console.error('Faltam DATABASE_URL ou MATCHING_DB_PASSWORD');
  process.exit(1);
}

const client = new pg.Client({ connectionString: admin });
await client.connect();
try {
  const role = client.escapeIdentifier(user);
  const secret = client.escapeLiteral(password);
  const { rowCount } = await client.query(
    'SELECT 1 FROM pg_roles WHERE rolname = $1',
    [user],
  );
  await client.query(
    rowCount
      ? `ALTER ROLE ${role} WITH LOGIN PASSWORD ${secret}`
      : `CREATE ROLE ${role} WITH LOGIN PASSWORD ${secret}`,
  );
  await client.query(`GRANT USAGE ON SCHEMA matching TO ${role}`);
  // Tabela a tabela, para não dar acesso ao histórico das migrações.
  const { rows } = await client.query(
    `SELECT tablename FROM pg_tables
      WHERE schemaname = 'matching' AND tablename <> '_prisma_migrations'`,
  );
  for (const { tablename } of rows) {
    const table = client.escapeIdentifier(tablename);
    await client.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON matching.${table} TO ${role}`,
    );
  }
  console.log(
    `Utilizador ${user}: acesso a ${rows.length} tabelas do schema matching`,
  );
} finally {
  await client.end();
}
