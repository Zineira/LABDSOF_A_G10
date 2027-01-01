# Contratos

**Estado:** Aceite · **Responsável:** Lourenço Mendes (EN-07) · **Última revisão:** 2026-12-30

Os contratos entre as fatias e entre a api e o worker (EN-07, #66). Cada fatia constrói contra eles desde o primeiro dia, com stubs das outras, sem esperar que o resto esteja feito.

| Pasta | O quê |
|---|---|
| [`openapi/api.yaml`](openapi/api.yaml) | Contrato HTTP da api (OpenAPI 3.1) |
| [`openapi/worker.yaml`](openapi/worker.yaml) | Contrato HTTP do worker, que só a api chama |
| [`events/`](events/) | Um JSON Schema por evento, mais o envelope comum |

## API

Cada operação tem dois campos próprios:

- `x-slice`: a fatia dona. É quem a implementa e quem muda o contrato.
- `x-status`: `implemented` (já está no `main`) ou `planned` (Sprint B, ainda por fazer).

Para ver o contrato com outro aspeto, abre o ficheiro no [Swagger Editor](https://editor.swagger.io) ou na extensão OpenAPI do editor.

## Eventos

| Evento | Quem publica | Quem consome |
|---|---|---|
| `LostItemReported` | api · F1 | worker · F4 (correspondência) |
| `LostItemErased` | api · F1 | worker · F4 (apaga a cópia da perda, US-04) |
| `FoundItemRegistered` | api · F2 | worker · F4 (correspondência) |
| `MatchSuggested` | worker · F4 | api · F4 (fila do vigilante) |
| `SuggestionValidated` | api · F4 | api · F5 (aviso por email) |
| `ClaimDecided` | api · F3 | — (registo das decisões até à auditoria do Sprint C) |

Todos têm o envelope comum ([`envelope.v1.schema.json`](events/envelope.v1.schema.json)): `type`, `eventId`, `occurredAt` e `correlationId`. Como se publicam e consomem está em [eventos](../../docs/sprint-b/02-publicar-e-consumir-eventos.md).

Os esquemas usam `unevaluatedProperties: false`: um evento com um campo que não está no contrato é inválido. É isto que impede que um dado pessoal entre num evento sem ninguém dar por isso (NFR-02, T-13).

## Como se verificam (CI)

| Teste | O que verifica |
|---|---|
| `apps/api/src/contracts/contracts.spec.ts` | Os dois documentos OpenAPI são válidos; cada operação diz a fatia e o estado; os esquemas dos eventos compilam, os exemplos são válidos, e um campo a mais ou um envelope incompleto são recusados; o `SuggestionValidated` que a api constrói cumpre o contrato |
| `apps/worker/src/contracts/events.contract.spec.ts` | Os eventos que o worker consome têm os campos que a correspondência usa; o `MatchSuggested` que o worker constrói cumpre o contrato |
| `apps/api/test/contracts.e2e-spec.ts` | As respostas reais da api, contra a base de dados, cumprem o OpenAPI; todas as operações `implemented` estão cobertas |

## Como mudar um contrato

1. **Quem muda é a fatia dona** (`x-slice` ou o produtor do evento), num PR revisto por quem consome.
2. **Mudança compatível** (campo novo opcional, endpoint novo): muda-se o ficheiro e acrescenta-se o exemplo.
3. **Mudança que parte quem consome** (tirar ou renomear um campo, torná-lo obrigatório): num evento, cria-se a versão seguinte (`<Evento>.v2.schema.json`) e mantém-se a v1 até todos os consumidores mudarem; na API, combina-se com quem a chama no mesmo PR.
4. **Ao implementar um endpoint `planned`**, passa-se para `implemented` e acrescenta-se ao `test/contracts.e2e-spec.ts`. O último teste desse ficheiro falha se uma operação `implemented` não estiver coberta.
5. **Ao publicar um evento**, acrescenta-se um teste na fatia que mostre que o evento que o código constrói cumpre o esquema.
