# ADR-005: Eventos em RabbitMQ, com outbox e consumidores idempotentes

**Estado:** Proposto (para o Sprint B, EN-04) · **Data:** 2026-10-31 · **Decidido por:** por decidir pela equipa (proposto por Nuno Oliveira)

## Contexto

O enunciado (6.3) pede pelo menos um workflow assíncrono com retries, eventos duplicados, falhas e consistência eventual. A correspondência e as notificações não podem atrasar o registo. Os eventos combinados no backlog são `LostItemReported`, `FoundItemRegistered`, `MatchSuggested` e `ClaimDecided`. O broker não faz parte do walking skeleton: entra na primeira semana do Sprint B (regra 1 das fatias).

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| **RabbitMQ** | Retries, filas de atraso e dead-letter queue nativos; interface para ver as filas; um container | Mais uma peça para operar |
| Fila em PostgreSQL (ex.: pg-boss) | Sem peça nova | Mistura transporte com a base de dados partilhada; mostra pior o workflow assíncrono |
| Kafka | Escalável, guarda o histórico | Excessivo para um campus; pesado de operar |
| Chamadas HTTP diretas | Simples | Se o worker estiver em baixo, o evento perde-se ou o registo falha |

## Decisão

**RabbitMQ**, com:

- **Outbox** na API: o evento é gravado na mesma transação que o registo e publicado depois. Nenhum evento se perde se o broker estiver em baixo.
- **Retries** com espera crescente (5 s, 30 s, 2 min) e depois **dead-letter queue**.
- **Consumidores idempotentes:** cada evento tem `eventId`; quem consome guarda os ids processados e ignora repetidos.
- **Eventos só com IDs** e o mínimo necessário (T-12, T-13), e um `correlationId` para seguir o pedido nos logs (EN-05).

## Consequências

- As sugestões e os avisos chegam com atraso. Como o vigilante revê as sugestões antes de avisar o dono, isso não afeta o membro.
- Os contratos dos eventos são publicados no 1.º dia do Sprint B (regra 2 das fatias).
- A dead-letter queue tem de aparecer no dashboard (EN-10), senão as falhas ficam escondidas.
