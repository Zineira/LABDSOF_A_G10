# ADR-010: Fotos dos objetos guardadas na base de dados

**Estado:** Proposto · **Data:** 2026-12-31 · **Decidido por:** Nuno Oliveira (F2), a confirmar pela equipa na review do PR da US-08.2

## Contexto

A US-08.2 (#126) junta fotos aos objetos em custódia. As fotos podem mostrar documentos, cartões ou caras, por isso têm as mesmas regras que os detalhes privados: só o vigilante e o administrador as veem (T-04), e nunca chegam ao worker, aos eventos nem ao modelo (NFR-02, US-15). O enunciado (6.4) desaconselha mais tecnologias sem justificação, o deploy é um Docker Compose num só servidor ([ADR-008](ADR-008-deployment-e-ci-cd.md)) e o backup já cobre a instância do PostgreSQL inteira (EN-11). O volume esperado é pequeno: algumas dezenas de objetos por semana, com até cinco fotos de até 5 MB cada.

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| **Coluna `bytea` no PostgreSQL** | As fotos ficam no mesmo backup e na mesma transação que o objeto, apagam-se com ele, e o acesso passa sempre pela api e pelos papéis | A base de dados cresce mais depressa; cada foto passa pela api |
| Ficheiros num volume do Docker | Simples e sem limite de tamanho na base de dados | Fica fora do backup atual; os ficheiros e as linhas podem desencontrar-se |
| Armazenamento de objetos (MinIO ou S3) com URLs assinados | Escala bem e o browser descarrega diretamente | Mais um serviço para operar e proteger; um URL assinado pode ser partilhado fora da portaria |

## Decisão

As fotos ficam na tabela `cases.found_item_photos`, numa coluna `bytea`, ligada ao objeto com `ON DELETE CASCADE`. A api aceita só JPEG e PNG, reconhecidos pelos primeiros bytes, até 5 MB e até cinco por objeto, e tira os metadados (EXIF, texto) antes de guardar. As imagens só se servem por `GET /found-items/{id}/photos/{photoId}`, com `Cache-Control: private, no-store`, e cada visualização fica na auditoria ([US-03](../sprint-c/auditoria-das-acoes-sensiveis.md)). Juntar uma foto não publica nenhum evento.

## Consequências

- Uma só regra de acesso e um só backup para os objetos e as suas fotos, sem mais serviços no Compose.
- A base de dados cresce cerca de 25 MB por objeto no pior caso. Com o volume esperado, isto chega para vários anos; se não chegar, a tabela pode passar para armazenamento de objetos sem mudar a api, porque a imagem já só se obtém por um endpoint.
- Cada imagem passa pela web e pela api, por isso não fica em cache. No balcão, isso significa que uma página com cinco fotos faz cinco pedidos.
