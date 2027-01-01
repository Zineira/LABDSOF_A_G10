# Como publicar e consumir eventos

**Estado:** Rascunho · **Responsável:** Francisco · **Última revisão:** 2026-12-06

Guia para as fatias que publicam ou consomem eventos. A decisão está no [ADR-005](../adr/ADR-005-comunicacao-assincrona.md); este documento diz como se usa o que foi construído na EN-04 (#63). Os campos de cada evento são definidos pela fatia que o publica (regra 2 das fatias, [backlog](../sprint-a/09-product-backlog.md)) e estão nos [contratos dos eventos](../../code/contracts/events/) (EN-07).

## Envelope

Todos os eventos têm estes campos, e cada fatia acrescenta os seus:

| Campo | O que é |
|---|---|
| `type` | Nome do evento, por exemplo `LostItemReported` |
| `eventId` | UUID único. É o que os consumidores usam para ignorar repetidos |
| `occurredAt` | Quando aconteceu (ISO 8601) |
| `correlationId` | Opcional. Segue o pedido entre api, broker e worker (EN-05) |

Os eventos levam só IDs e campos públicos, nunca dados pessoais nem detalhes privados (T-12, T-13, NFR-02).

```ts
type LostItemReported = DomainEvent<'LostItemReported'> & { lostReportId: string; /* ... */ };
const event = createEvent<LostItemReported>({ type: 'LostItemReported', lostReportId });
```

`createEvent` preenche o `eventId`, o `occurredAt` e o `correlationId` do pedido em curso ([10-logs-health-checks-e-metricas.md](10-logs-health-checks-e-metricas.md#correlation-id)).

## Publicar

**Na api, publica-se sempre pelo outbox**, na mesma transação que grava os dados. Assim, se o broker estiver em baixo, o registo funciona na mesma e o evento sai quando o broker voltar (NFR-03):

```ts
await this.prisma.$transaction(async (tx) => {
  const report = await tx.lostItemReport.create({ data });
  await this.outbox.add(tx, createEvent<LostItemReported>({ type: 'LostItemReported', lostReportId: report.id }));
});
```

Um ciclo na api (a cada segundo, `OUTBOX_INTERVAL_MS`) publica o que estiver por publicar, por ordem.

**No worker**, que não tem base de dados, publica-se diretamente com `EventPublisher.publish(event)` dentro do handler. Se o broker falhar, o handler falha e o evento que o originou é repetido.

## Consumir

```ts
@Injectable()
export class NotificationsConsumer implements OnModuleInit {
  constructor(private readonly events: EventSubscriber) {}

  onModuleInit() {
    this.events.subscribe<SuggestionValidated>('SuggestionValidated', 'notifications', (e) => this.notify(e));
  }
}
```

- O segundo argumento é o nome do consumidor. Tem de ser estável, porque é o nome da fila (`api.notifications`, `worker.matching`).
- Cada consumidor tem a sua fila, os seus retries e a sua dead-letter queue. Se a api tiver dois consumidores do mesmo evento, cada um recebe-o uma vez.
- **Repetidos:** um evento que o consumidor já tratou é ignorado. Na api, os eventos tratados ficam na tabela `processed_events`; no worker ficam em memória e perdem-se ao reiniciar. Isto não chega quando o mesmo evento chega duas vezes ao mesmo tempo (o bus entrega várias mensagens em paralelo): as duas entregas podem correr o handler antes de alguma o marcar. Por isso, um consumidor com efeitos que não se podem repetir tem de os proteger ele próprio. Por exemplo, o dos avisos (US-17) bloqueia a linha do aviso enquanto envia o email.
- **Falhas:** se o handler lançar um erro, o evento volta a ser entregue depois de 5 s, 30 s e 2 min (`EVENT_RETRY_DELAYS_MS`). Depois da última tentativa, vai para a fila `<serviço>.<consumidor>.dlq`, com o erro no cabeçalho `x-error`.
- **Mudar os tempos de retry:** as filas `.retry.N` guardam o tempo de espera quando são criadas. Se mudar o `EVENT_RETRY_DELAYS_MS` com as filas já criadas, o arranque falha com `PRECONDITION_FAILED`; é preciso apagar antes as filas `.retry.N` na interface de gestão.

## Correr localmente

- Com `RABBITMQ_URL` no `.env` (ver `.env.example`), a api e o worker usam o RabbitMQ do `docker compose`. A interface de gestão, com as filas e as dead-letter queues, está em http://localhost:15672.
- Sem `RABBITMQ_URL`, os eventos são entregues em memória, dentro do mesmo processo. Serve para desenvolver e para testes unitários, mas a api e o worker não falam um com o outro. Em produção (`NODE_ENV=production`, como nas imagens Docker), a api e o worker não arrancam sem `RABBITMQ_URL`.
- Os testes e2e da api (`pnpm test:e2e`) precisam do PostgreSQL e do RabbitMQ, e o CI arranca os dois.

## O que ainda não está feito

- O tamanho das filas e da dead-letter queue já está no `/metrics` ([10-logs-health-checks-e-metricas.md](10-logs-health-checks-e-metricas.md#métricas)), mas o dashboard é a EN-10 (#69).
- Já são publicados e consumidos `LostItemReported` e `LostItemErased` (F1), `FoundItemRegistered` (F2), `MatchSuggested` e `SuggestionValidated` (F4). O `ClaimDecided` (F3, US-21 e US-24, campos em [06-balcao-confirmar-posse-e-entregar.md](06-balcao-confirmar-posse-e-entregar.md#evento-claimdecided)) já se publica pelo outbox; os consumidores (notificações e auditoria) ficam para o Sprint C. As sugestões fecham-se na própria entrega, na mesma transação.
