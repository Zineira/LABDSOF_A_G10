# ADR-004: PostgreSQL com Prisma, um schema por componente

**Estado:** Aceite (PostgreSQL e Prisma) · Proposto (um schema por componente) · **Data:** 2026-10-31 · **Decidido por:** Equipa (Discord, 28/10); Prisma no walking skeleton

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
