# ADR-004: PostgreSQL com Prisma, um schema por componente

**Estado:** Aceite · **Data:** 2026-10-31 · **Decidido por:** Equipa, 2026-11-01 (PostgreSQL e Prisma já no walking skeleton; um schema por componente no Sprint B)

## Contexto

Os dados são relacionais (perdas, objetos, sugestões, confirmações, entregas) e a confirmação e a entrega precisam de transações para não entregar o mesmo objeto duas vezes. O enunciado (6.4) desaconselha várias tecnologias de base de dados sem justificação. Cada componente tem de ser dono dos seus dados ([ADR-002](ADR-002-fronteiras-do-backend.md)) e cada fatia só escreve nas suas tabelas (regra 4 do backlog).

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| **PostgreSQL** | Relacional, transações, `pg_trgm` para semelhança de texto nas regras de correspondência | — |
| MongoDB | Esquema flexível | As regras precisam de transações e relações; seria mais uma tecnologia |
| PostgreSQL + base vetorial | Pesquisa por embeddings | Complexidade a mais para o MVP; reavaliar depois da avaliação da IA (EV-02) |
| Uma instância por componente | Isolamento total | Duas bases para operar e fazer backup |
| ORM: **Prisma** vs TypeORM vs SQL à mão | Prisma: esquema declarativo, migrações versionadas, queries parametrizadas (T-15) | Prisma: menos flexível em queries complexas |

## Decisão

**PostgreSQL 18** com **Prisma 7**, como no skeleton. Uma instância com dois schemas: `cases` (API) e `matching` (worker), cada um com um utilizador de BD com permissões só no seu schema. Migrações versionadas em `code/apps/api/prisma/migrations`, aplicadas pelo serviço `migrate` antes de a API arrancar.

## Consequências

- Consistência forte dentro da API (transação e controlo de concorrência otimista no objeto).
- O isolamento entre componentes fica garantido por permissões, não só por convenção.
- Um só ponto de backup (EN-11). Se a base de dados falhar, os dois componentes falham (modo degradado em [05](../sprint-a/05-architecture-and-technology.md#modo-degradado)).

## Estado no fim do Sprint B (2026-12-06)

A decisão mantém-se. A implementação ficou assim:

| Parte da decisão | Estado |
|---|---|
| PostgreSQL 18 e Prisma 7 | Feito |
| Schema `cases` da api, com migrações em `code/apps/api/prisma/migrations` aplicadas pelo `migrate` | Feito. Cada fatia tem o seu ficheiro de esquema e as suas tabelas ([03-convencoes-da-base-de-dados.md](../sprint-b/03-convencoes-da-base-de-dados.md), EN-13) |
| Schema `matching` do worker, com migrações próprias em `code/apps/worker/prisma/migrations` aplicadas pelo `migrate-worker` | Feito (EN-14). O histórico de migrações do worker fica em `matching._prisma_migrations`, separado do da api |
| Utilizador do worker só com permissões em `matching` | Feito (EN-14): `matching_worker`, com `USAGE` no schema e DML nas tabelas, sem acesso a `cases` nem permissão para criar tabelas. Um teste e2e confirma que não lê `cases` |
| Utilizador da api só com permissões em `cases` | **Sprint C.** A api ainda usa o utilizador administrador do PostgreSQL, que também corre as migrações. Separar os dois exige um utilizador para migrar e outro para a aplicação |
| Um só ponto de backup | Feito (EN-11, antecipada): o `db-backup` faz o backup da instância toda; a reposição testada verifica `cases` e, com a EN-14, também `matching` ([12-backup-e-reposicao-da-bd.md](../sprint-b/12-backup-e-reposicao-da-bd.md)) |

Até a parte da api estar feita, o isolamento entre componentes vale num só sentido: o worker não lê os dados da api, mas a api ainda podia ler os do worker. A api não tem código que o faça.
