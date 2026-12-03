# Balcão: abrir o caso, confirmar a posse e entregar

**Estado:** Rascunho · **Responsável:** Leonardo Gomes (F3) · **Última revisão:** 2026-12-03

Como funciona o balcão no Sprint B: US-20 (#50), US-21 (#51) e US-24 (#54). Junta o que já está definido no [modelo de domínio](../sprint-a/04-domain-model.md), na [arquitetura](../sprint-a/05-architecture-and-technology.md) e no [backlog](../sprint-a/09-product-backlog.md), e diz o que a F3 precisa das outras fatias. O que os documentos não definem, ou definem de formas diferentes, está em [Pontos em aberto](#pontos-em-aberto).

**Feito:** abrir o caso (US-20) e decidir a posse (US-21). **Falta:** a entrega (US-24).

## Fluxo

**Com aviso**

1. A pessoa mostra o código do caso que recebeu no aviso (US-17).
2. O vigilante abre o caso: vê a perda ao lado do objeto e dos seus detalhes privados, e as perguntas sugeridas. Abrir o caso só lê: o objeto não muda de estado.
3. Faz as perguntas de viva voz e confirma a identidade. Aprova, e o objeto passa a «Em confirmação», ou rejeita com um motivo.
4. Se aprovou, regista a entrega na mesma ida ao balcão.

**Sem aviso**

1. A pessoa descreve o que perdeu e o vigilante procura o objeto no inventário.
2. Abre o caso a partir do objeto. Se a pessoa tiver um registo de perda, o vigilante liga-o.
3. O resto é igual. A entrega fica registada como «sem aviso», sem código do caso, e continua a exigir a posse e a identidade confirmadas.

```mermaid
flowchart LR
    A[Código do caso] --> C[Abrir o caso]
    B[Objeto do inventário] --> C
    C --> D{Posse e identidade}
    D -- aprovada --> E[Entrega]
    D -- rejeitada, com motivo --> F[Objeto fica «Em custódia»]
```

## Endpoints

Todos na api e só para o vigilante ([doc 05](../sprint-a/05-architecture-and-technology.md)).

| Método | Caminho | O que faz | História |
|---|---|---|---|
| `GET` | `/cases/:caseCode` | Abre o caso pelo código do aviso: perda, objeto, detalhes privados e perguntas sugeridas | US-20 |
| `GET` | `/cases/without-notice/:foundItemId` | Abre o caso sem aviso, a partir de um objeto do inventário: objeto, detalhes privados e perguntas sugeridas | US-20 |
| `POST` | `/desk-confirmations` | Regista a decisão: aprovada ou rejeitada, e como foi confirmada a identidade. Sem aviso, recebe o objeto em vez do código | US-21 |
| `POST` | `/desk-confirmations/:id/handover` | Regista a entrega e fecha o caso | US-24 |

**`POST /desk-confirmations`**

```json
{
  "caseCode": "K7Q-4MZ",
  "foundItemId": null,
  "lostReportId": null,
  "result": "APPROVED",
  "rejectionReason": null,
  "identityCheck": "ISEP_CARD"
}
```

- Com aviso, vem o `caseCode`. O formato é da F4, que o gera ao validar a sugestão (US-14). Sem aviso, vem o `foundItemId` e, se a pessoa tiver um registo de perda, o `lostReportId`. Nunca os dois: com o `caseCode`, o objeto e a perda já vêm do caso.
- `rejectionReason` é obrigatório quando `result` é `REJECTED` (regra 12), e só se indica nesse caso.
- `identityCheck` é obrigatório quando `result` é `APPROVED`: `ISEP_CARD`, `ID_DOCUMENT` ou `OTHER`. Ao rejeitar é opcional, porque a identidade pode ter sido confirmada e as respostas não baterem certo. Não há campo de texto, para não se copiar o número do documento (US-21).
- As respostas às perguntas não se guardam: o vigilante regista só o resultado, como no doc 04.
- Só se decide sobre um objeto «Em custódia». Aprovar passa-o a «Em confirmação», à espera da entrega; rejeitar deixa-o como está.
- Responde `201` com a confirmação registada. Na web, a página do caso volta a abrir com o resultado e o estado novo do objeto.

**`POST /desk-confirmations/:id/handover`** não tem corpo. Quem entrega vem da sessão, e o código do caso e a identidade já ficaram na confirmação, que tem de estar `APPROVED`. A pessoa a quem se entrega é o dono do registo de perda ligado; sem registo de perda, fica só a identidade confirmada (doc 04).

**Erros:** `400` pedido inválido · `403` não é vigilante · `404` código do caso, objeto ou confirmação que não existe · `409` o objeto ou a confirmação não está no estado certo, o objeto já tem uma confirmação aprovada (regra 13), ou foi alterado por outro pedido ao mesmo tempo.

**Perguntas sugeridas:** uma pergunta fixa por campo dos detalhes privados (por exemplo «De que cor é?» ou «O que tem dentro?»). Não usam o modelo de linguagem, porque os detalhes privados nunca lhe são enviados (regra 6, US-15).

## Tabela da F3

`desk_confirmations`, no schema `cases`, no ficheiro do schema da F3 (EN-13, #137). A entrega fica na mesma linha, porque o `Handover` é uma entidade dentro da `DeskConfirmation` (doc 04).

| Coluna | Tipo | Notas |
|---|---|---|
| `id` | uuid | |
| `found_item_id` | uuid | Sempre preenchido |
| `lost_report_id` | uuid, opcional | Vazio sem aviso e sem registo de perda |
| `suggestion_id` | uuid, opcional | Vazio sem aviso |
| `case_code` | texto, opcional | Vazio sem aviso |
| `without_notice` | booleano | |
| `guard_id` | uuid | Quem decidiu |
| `status` | `APPROVED`, `REJECTED`, `HANDED_OVER` | O resultado da decisão e, depois, a entrega (estados do doc 04) |
| `rejection_reason` | texto, opcional | |
| `identity_check` | `ISEP_CARD`, `ID_DOCUMENT`, `OTHER`, opcional | |
| `handed_over_by_id` | uuid, opcional | Preenchido na entrega |
| `handed_over_at` | data e hora, opcional | Preenchido na entrega |
| `created_at` | data e hora | |
| `updated_at` | data e hora | Muda na entrega |

Um índice único parcial em `found_item_id`, só para `APPROVED` e `HANDED_OVER`, garante que um objeto só tem uma confirmação aprovada (regra 13). Duas restrições `CHECK` repetem na base de dados as regras da decisão: rejeitar exige motivo, aprovar exige `identity_check`. O Prisma não cria nenhum dos três, por isso ficam em SQL na migração.

## Estados em cada passo

| Passo | Objeto (F2) | Perda (F1) | Sugestão (F4) | Confirmação (F3) |
|---|---|---|---|---|
| Abrir o caso | — (só lê) | — | — | — |
| Aprovar | `IN_CUSTODY → IN_CONFIRMATION` | — | — | `APPROVED` |
| Rejeitar | Fica `IN_CUSTODY` | `POSSIBLE_MATCH → OPEN` (ainda não: ponto em aberto 6) | — | `REJECTED` |
| Entregar | `IN_CONFIRMATION → HANDED_OVER` | `POSSIBLE_MATCH → RESOLVED`, ou `OPEN → RESOLVED` sem aviso | Esta passa a `CONFIRMED`; as outras do mesmo objeto a `OBSOLETE` | `APPROVED → HANDED_OVER` |

Com ou sem aviso, abrir o caso só lê (ponto em aberto 2). Sem aviso, rejeitar não muda nem o objeto nem a perda.

A entrega muda tudo numa transação, chamando os serviços das fatias donas, sem escrever nas tabelas delas (#54). O objeto usa controlo de concorrência otimista (doc 04): se dois pedidos o mudarem ao mesmo tempo, um recebe `409`.

## O que a F3 precisa das outras fatias

Cada fatia expõe um serviço na api. Até existir, a F3 usa um stub com a mesma interface, para não esperar por ninguém (regra 3 das [regras entre fatias](../sprint-a/09-product-backlog.md)). Os métodos que mudam estado recebem a transação de quem os chama, como o `outbox.add(tx, …)` da EN-04.

| Fatia | O que a F3 precisa |
|---|---|
| F4 (Henrique) | Encontrar a sugestão validada pelo código do caso; passá-la a `CONFIRMED`; passar as outras do mesmo objeto a `OBSOLETE` |
| F2 (Nuno) | O objeto com os detalhes privados; mudar o seu estado com controlo de concorrência; o utilizador autenticado e o papel de vigilante (US-01) |
| F1 (Lourenço) | A perda vista pelo vigilante, com a identidade do dono, que só aparece no balcão (regra 6); mudar o seu estado |
| F5 (Francisco) | A outbox da EN-04 (#63), para publicar o `ClaimDecided` |

## Evento `ClaimDecided`

Publicado pela api ao aprovar, ao rejeitar e ao entregar, pela outbox, na mesma transação da mudança. Tem o envelope comum (`type`, `eventId`, `occurredAt` e `correlationId`, ver [eventos](eventos.md)) e só leva identificadores: nem dados pessoais nem detalhes privados. Os nomes dos campos são os mesmos do `SuggestionValidated`.

```json
{
  "type": "ClaimDecided",
  "eventId": "…",
  "occurredAt": "2026-12-05T10:30:00.000Z",
  "correlationId": "…",
  "deskConfirmationId": "…",
  "foundItemId": "…",
  "lostReportId": "…",
  "suggestionId": "…",
  "caseCode": "K7Q-4MZ",
  "withoutNotice": false,
  "status": "HANDED_OVER"
}
```

Sem aviso, `lostReportId`, `suggestionId` e `caseCode` podem vir a `null`. Consumidores (doc 05): a api, para as notificações e a auditoria, e o worker.

## Auditoria

A regra 14 pede um `AuditEntry` em cada consulta, decisão e entrega, mas a auditoria (US-03) só chega no Sprint C. Até lá, cada passo deixa uma linha de log JSON com o vigilante, o caso e o correlation ID (EN-05), e o `ClaimDecided` fica como registo das decisões.

## Testes

- Unitários: as regras (motivo obrigatório, identidade obrigatória, uma só confirmação aprovada, estados permitidos). Da US-21: `desk-decision.spec.ts` e `desk-confirmations.service.spec.ts`.
- Integração: os endpoints contra a base de dados, com os stubs das outras fatias. Da US-21: `desk-confirmations.e2e-spec.ts`, com os pedidos recusados, duas aprovações ao mesmo tempo e as regras guardadas na base de dados.
- Contrato: o formato do `ClaimDecided`. Por agora verifica-se no teste de integração; o JSON Schema entra em `code/contracts/` quando o #188 estiver na `main`.
- Para a demo, usa-se o seed da jornada (EN-16, #140), que já traz uma sugestão validada com código do caso.

## Pontos em aberto

1. **Quando a sugestão passa a `CONFIRMED`.** O doc 04 diz que é com a posse aprovada; o backlog e a #54 dizem que é na entrega. Este documento segue a #54. Falta corrigir o doc 04.
2. **Abrir o caso muda o estado do objeto, mas é um `GET`.** O doc 04 diz que o objeto passa a «Em confirmação» ao abrir o caso, e o doc 05 diz que abrir o caso é o `GET /cases/:caseCode`. Um `GET` não devia mudar dados: repete-se se o vigilante recarregar a página. E nada diz o que acontece se a pessoa sair do balcão antes da decisão: o objeto fica «Em confirmação». **Decidido a 2026-12-03 (#50):** abrir o caso só lê, e o objeto passa a «Em confirmação» quando o vigilante aprova a posse, com ou sem aviso. O doc 04 foi corrigido com a US-21.
3. **Quem marca as sugestões como `OBSOLETE`.** O doc 05 diz que é o worker, ao receber o `ClaimDecided`. Mas as sugestões publicadas estão na api, e o worker só escreve no seu schema ([ADR-004](../adr/ADR-004-base-de-dados.md), doc 12). E a #54 diz que é a entrega que as fecha, pelo serviço da F4. Este documento segue a #54.
4. **Uma transação com serviços de quatro fatias.** Para a entrega ser atómica, os serviços da F1, da F2 e da F4 têm de receber a transação (`Prisma.TransactionClient`), como a outbox. É preciso combinar isto com o Nuno, o Lourenço e o Henrique.
5. **Sem aviso, falta encontrar a perda da pessoa.** Ver o objeto com os detalhes privados e as perguntas já existe (`GET /cases/without-notice/:foundItemId`, #50). Falta encontrar o registo de perda da pessoa (o backlog fala em pesquisar «pelo utilizador autenticado», US-20): só é possível quando a perda tiver dono, e a pesquisa seria da F1. A api já aceita o `lostReportId` na decisão (US-21), mas a web ainda não o pede.
6. **A perda ainda não tem estado.** Com aviso, rejeitar a posse devia voltar a perda a «Aberta» (`POSSIBLE_MATCH → OPEN`, doc 04), mas a tabela da F1 ainda não tem estado. Quando tiver, a F1 dá um serviço que recebe a transação, como o `changeStatus` do objeto, e a decisão chama-o.
7. **A posse foi aprovada, mas a pessoa sai sem levar o objeto.** O objeto fica «Em confirmação» e nada o volta a «Em custódia». Na mesma ida ao balcão não devia acontecer, porque a entrega se regista logo a seguir. Proposta para a US-24: o vigilante pode anular a aprovação, com motivo, e o objeto volta a «Em custódia». Falta decidir que estado fica na confirmação, porque o doc 04 só prevê `APPROVED → HANDED_OVER`.
