# Base de dados: convenções do Sprint B

**Estado:** Aceite · **Responsável:** Nuno Oliveira (F2) · **Última revisão:** 2026-12-05

Regras para cada fatia criar as suas tabelas sem esperar pelas outras (EN-13, #137). A decisão está no [ADR-004](../adr/ADR-004-base-de-dados.md) e os agregados e estados no [modelo de domínio](../sprint-a/04-domain-model.md).

## Onde fica cada modelo

O schema do Prisma está dividido em ficheiros, em `code/apps/api/prisma/schema/`:

| Ficheiro | O que tem | Fatia |
|---|---|---|
| `base.prisma` | O `generator` e o `datasource`. Só se muda com acordo da equipa | Todas |
| `f1-perdas.prisma` | Perdas e pedidos de mais detalhes | F1 (Lourenço) |
| `f2-portaria.prisma` | Utilizadores, objetos encontrados, locais de entrega e categorias | F2 (Nuno) |
| `f3-balcao.prisma` | Confirmações no balcão e entregas | F3 (Leonardo) |
| `f4-correspondencia.prisma` | Sugestões validadas e código do caso | F4 (Henrique) |
| `f5-plataforma.prisma` | Outbox, eventos tratados e notificações | F5 (Francisco) |

Quem ainda não tem ficheiro cria-o com o nome da tabela acima. Cada fatia só escreve nas suas tabelas; o que precisa de outra fatia pede-o ao serviço dela, como em [06-balcao-confirmar-posse-e-entregar.md](06-balcao-confirmar-posse-e-entregar.md#o-que-a-f3-precisa-das-outras-fatias).

## Nomes

| O quê | Regra | Exemplo |
|---|---|---|
| Schema | Todas as tabelas da api ficam em `cases`. Cada modelo tem `@@schema("cases")` | |
| Modelo | Nome do agregado do doc 04, em inglês e no singular | `FoundItem` |
| Tabela | `snake_case` no plural, com `@@map` | `found_items` |
| Coluna | `snake_case`, com `@map` | `custody_code` |
| Chave primária | `id`, UUID gerado pela base de dados | `@id @default(uuid()) @db.Uuid` |
| Referência a outro agregado | Só o ID, sem relação do Prisma entre fatias (regra 1 do doc 04) | `foundItemId String @map("found_item_id") @db.Uuid` |
| Estados | `enum` do Prisma com os nomes do doc 04, em maiúsculas | `IN_CUSTODY` |
| Datas | `created_at` e, se a linha muda, `updated_at` | |
| Concorrência | Um agregado que pode ser mudado por dois pedidos ao mesmo tempo tem `version Int @default(0)` | `FoundItem` |

Dentro da mesma fatia pode haver relações do Prisma (por exemplo, `FoundItem` com `DropOffPoint`).

## Migrações

1. Muda-se só o ficheiro da sua fatia.
2. Cria-se a migração na própria branch: `pnpm --filter api exec prisma migrate dev --name <descricao>`. Uma migração por história.
3. Antes do merge, faz-se rebase ou merge da `main`. Se outra migração entrou entretanto e a vossa tem data anterior, apaga-se a vossa pasta de migração e volta-se a criar, para ficar depois.
4. O que o Prisma não gera (por exemplo, um índice único parcial) escreve-se em SQL na mesma migração.
5. Dados de referência que têm de existir em todos os ambientes (locais de entrega, categorias) entram por migração, com `ON CONFLICT DO NOTHING`. Dados de demonstração vão para o seed da jornada (EN-16, #140).

As migrações correm no CI (`prisma migrate deploy`, antes dos testes e2e) e no `docker compose`, no serviço `migrate`, antes de a api arrancar.

## Seed da jornada

O seed da jornada (EN-16, #140) põe a jornada a meio, para desenvolvimento e para a demo. Corre-se à mão, depois das migrações:

```sh
pnpm --filter api seed                                   # fora do Docker, com o code/.env
docker compose run --rm migrate pnpm --filter api seed   # com o docker compose
```

Deixa, além dos utilizadores de teste e dos balcões, que já vêm das migrações:

| Passo | Fatia | Dados |
|---|---|---|
| 1 | F1 | Duas perdas abertas da Marta (`membro@lostfound.local`): uma garrafa azul e umas chaves |
| 2 | F2 | Dois objetos em custódia, registados pela Rosa (`vigilante@lostfound.local`): `OBJ-DEMG7A` (garrafa, Portaria H) e `OBJ-DEMK3C` (chaves, Bloco B) |
| 3 | F4 | Uma sugestão por decidir (garrafa) e uma validada com o código do caso `CASO-DEMQ7K` (chaves), mais o `SuggestionValidated` dessa validação no outbox |

A api publica o evento do outbox como numa validação a sério: a perda das chaves passa a «possível correspondência» e a Marta recebe o aviso, com o email no Mailpit. Para isso a api e o RabbitMQ têm de estar a correr.

Regras:

- Um ficheiro SQL por fatia em `apps/api/prisma/seed/`, com o número do passo da jornada (`01-f1-perdas.sql`, `02-f2-portaria.sql`, ...). O `seed.mjs` corre-os por essa ordem, numa só transação.
- Quem cria tabelas acrescenta os dados da sua história no ficheiro da sua fatia (Definition of Done).
- Só dados sintéticos, IDs fixos e `ON CONFLICT DO NOTHING`: pode correr várias vezes e não duplica nada.
- Nunca corre sozinho: não está nas migrações, no deploy nem no CI, e recusa com `NODE_ENV=production`.

Limitação (proposta para quando entrar a EN-14, #221): o seed só escreve no schema `cases`. A projeção do worker não conhece estas perdas nem estes objetos, por isso uma perda ou um objeto novo não é comparado com eles.

## SQL à mão

Uma query em SQL (`$queryRaw`) tem de dizer o schema, porque o `search_path` continua a ser `public`: `FROM cases.notifications`.

## Base de dados do worker

O worker tem o seu próprio schema, `matching`, com a projeção da correspondência: as perdas e os objetos só com os campos públicos dos eventos, os pares já sugeridos e os eventos já tratados (EN-14, #138). O schema do Prisma está em `code/apps/worker/prisma/schema.prisma` e as migrações em `code/apps/worker/prisma/migrations/`.

| O quê | Como |
|---|---|
| Migrações | `pnpm --filter worker exec prisma migrate deploy`, com o utilizador de administração. O histórico fica em `matching._prisma_migrations`, separado do da api, que fica no `public` |
| Utilizador | `matching_worker`, criado por `apps/worker/prisma/grant-worker-role.mjs` com a password do `MATCHING_DB_PASSWORD`. Só tem `USAGE` no schema `matching` e `SELECT`, `INSERT`, `UPDATE` e `DELETE` nas tabelas dele. Não vê o `cases` nem cria tabelas no `public` |
| Docker Compose | O serviço `migrate-worker` corre as migrações e o script, e o worker só arranca depois. O worker liga-se como `matching_worker` |
| CI | Os mesmos dois passos, depois das migrações da api e antes dos testes e2e. O e2e do worker verifica que a projeção sobrevive a um reinício e que o `matching_worker` não lê o `cases` |
| Sem base de dados | Sem `DATABASE_URL` (testes unitários, desenvolvimento sem Postgres), a projeção fica em memória e perde-se ao reiniciar. O worker avisa no log |

Uma migração nova do worker que crie tabelas precisa de voltar a correr o script, para dar as permissões ao `matching_worker`. O `migrate-worker` já faz isso sempre.

## O que fica para depois

A api e o `migrate` continuam a usar o utilizador de administração. Um utilizador só com acesso ao `cases`, como o do worker, fica para o Sprint C (ADR-004).
