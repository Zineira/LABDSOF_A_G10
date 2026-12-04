# Base de dados: convenções do Sprint B

**Estado:** Aceite · **Responsável:** Nuno Oliveira (F2) · **Última revisão:** 2026-12-03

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

Quem ainda não tem ficheiro cria-o com o nome da tabela acima. Cada fatia só escreve nas suas tabelas; o que precisa de outra fatia pede-o ao serviço dela, como em [balcao.md](balcao.md#o-que-a-f3-precisa-das-outras-fatias).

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

## SQL à mão

Uma query em SQL (`$queryRaw`) tem de dizer o schema, porque o `search_path` continua a ser `public`: `FROM cases.notifications`.

## O que fica para depois

O ADR-004 pede um utilizador da base de dados por componente, com permissões só no seu schema. Entra quando o worker tiver o schema `matching`; até lá, a api e o `migrate` usam o mesmo utilizador.
