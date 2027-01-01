# Auditoria das ações sensíveis

**Estado:** Feito · **Responsável:** Nuno Oliveira (F2) · **Última revisão:** 2026-12-31

Este documento descreve a auditoria da US-03 (#33): que ações ficam registadas, o que cada linha guarda, porque é que a tabela não se pode alterar e como o administrador a consulta. Segue a regra 14 do [modelo de domínio](../sprint-a/04-domain-model.md) e substitui o registo provisório em logs descrito no [doc 06 do Sprint B](../sprint-b/06-balcao-confirmar-posse-e-entregar.md#auditoria).

## Ações registadas

Cada ação abaixo deixa uma linha na tabela `cases.audit_log`. A tabela seguinte indica onde a linha é criada e a que registo se refere.

| Ação | Quando | Objeto (`foundItemId`) | Registo (`targetId`) |
| --- | --- | --- | --- |
| `PRIVATE_DETAILS_VIEWED` | O vigilante ou o administrador abre um objeto (`GET /found-items/:id`) ou um caso no balcão, com ou sem aviso | O objeto | A sugestão, quando o caso vem de um aviso |
| `INVENTORY_VIEWED` | Alguém consulta o inventário (`GET /found-items`) | — | — (o `detail` guarda o número de objetos mostrados) |
| `LOST_REPORT_VIEWED` | O vigilante ou o administrador abre uma perda (`GET /lost-items/:id`). O dono a abrir a sua não fica registado | — | A perda |
| `CLAIM_APPROVED` e `CLAIM_REJECTED` | O vigilante decide a posse no balcão (US-21) | O objeto | A confirmação no balcão |
| `ITEM_HANDED_OVER` | O vigilante regista a entrega (US-24) | O objeto | A confirmação no balcão |
| `ABUSE_BLOCKED` | Um pedido é bloqueado pelos limites contra abuso (US-23), no máximo uma linha por hora para cada limite e pessoa | — | O utilizador bloqueado, quando não é o ator (no balcão, o ator é o vigilante). O `detail` guarda o limite |

As decisões e a entrega são gravadas na mesma transação que a mudança de estado, por isso uma decisão nunca fica sem linha na auditoria, e uma linha nunca fica sem a decisão. As consultas são gravadas depois de a resposta estar pronta: se a escrita falhar, o pedido não falha, e o erro vai para os logs. Um pedido recusado (403, 404 ou 409) não deixa linha, a não ser que seja um bloqueio por abuso.

Nos bloqueios por abuso, só o primeiro de cada hora fica na tabela, para cada limite e pessoa. Como as linhas não se podem apagar, uma por pedido recusado deixava que o próprio abuso a enchesse. Todos os bloqueios contam na métrica `abuse_blocks_total` e ficam nos logs. Os bloqueios por IP dão uma só linha por hora, sem o IP e sem ator. Esta contagem está na memória da api e recomeça quando ela reinicia.

A regra 14 também fala em consultar um registo de perda e em pedir detalhes ao dono. A perda fica registada quando o vigilante ou o administrador a abre, e também quando aparece num caso aberto no balcão. O pedido de detalhes (US-33) ainda não existe, e quando existir deve usar o mesmo serviço.

A fila de sugestões (`GET /match-suggestions`) também mostra a descrição, a categoria, o local e a data das perdas, mas não fica registada. O vigilante abre a fila muitas vezes por dia, e cada abertura mostra dezenas de perdas, por isso cada leitura dava uma linha que não diz nada sobre um caso em concreto. A fila não mostra o nome nem o email do dono (T-20), e o que o vigilante faz a seguir (validar, rejeitar, abrir o caso) já fica registado.

## O que cada linha guarda

Cada linha guarda a ação, o ator (o id e o papel do utilizador), o objeto e o registo a que se refere, um `detail` curto, o correlation ID do pedido (EN-05) e a data. Os detalhes privados do objeto, os textos livres (como o motivo da rejeição) e dados pessoais como o email nunca entram na tabela (NFR-02). O nome do ator só aparece quando o administrador consulta a auditoria, porque vem da tabela `user` nesse momento.

O ator pode ficar vazio. Isto acontece num bloqueio por IP, em que ainda não há sessão. As colunas não têm chaves estrangeiras, para uma linha nunca impedir que se apague um objeto ou um utilizador, nem desaparecer com eles.

## Só se acrescentam linhas

A migração `20261230100000_audit_log` cria dois triggers na base de dados. Um recusa qualquer `UPDATE` ou `DELETE` de uma linha, e o outro recusa o `TRUNCATE` da tabela, com a mensagem «A auditoria só aceita linhas novas (US-03)». A regra fica na base de dados e não no código, por isso também vale para quem se ligue diretamente à base de dados. Isto tem uma consequência. O [doc 12](../sprint-a/12-security-and-privacy.md#retention-considerations) prevê apagar a auditoria no fim de um prazo maior do que o dos casos, e a tabela, como está, não o permite. É uma limitação conhecida ([EV-07](limitacoes-e-divida-tecnica.md)). Para a resolver é preciso uma função na base de dados que apague só as linhas mais antigas do que o prazo, com um utilizador próprio, e que corra a partir da tarefa de retenção (US-25). Essa mudança precisa de uma nova migração, e por isso fica visível no histórico do repositório.

## Consultar a auditoria

Só o administrador consulta a auditoria, com `GET /audit-log`. O vigilante e o membro recebem 403. A resposta traz as 200 linhas mais recentes, das mais recentes para as mais antigas, e aceita os seguintes filtros, que se podem combinar:

- `action`, uma das ações da tabela acima;
- `actorId`, o utilizador que fez a ação;
- `foundItemId`, o objeto;
- `from` e `to`, o intervalo de datas.

O formato da resposta está no contrato, em `code/contracts/openapi/api.yaml` (`AuditEntry`).

## Testes

Os testes unitários verificam que o serviço de casos e o balcão chamam a auditoria com a ação certa e, nas decisões, dentro da mesma transação (`cases.service.spec.ts` e `desk-confirmations.service.spec.ts`). O teste de integração `audit.e2e-spec.ts` corre contra a base de dados e verifica o seguinte:

- cada ação fica registada com o ator e o correlation ID, incluindo a perda aberta pelo vigilante ou pelo administrador, mas não pelo dono;
- um pedido que falha não deixa linha;
- os detalhes privados não entram na tabela;
- o `UPDATE`, o `DELETE` e o `TRUNCATE` são recusados;
- só o administrador consulta a auditoria;
- os filtros inválidos dão 400.

Os bloqueios por abuso testam-se em `abuse-blocks.spec.ts` (uma linha por hora) e em `abuse-limits.e2e-spec.ts` (o assistente, as perdas abertas e o balcão, contra a base de dados).

A rota também está na tabela de permissões (`roles.e2e-spec.ts`) e no teste de contrato (`contracts.e2e-spec.ts`).
