# Desempenho e escalabilidade

**Estado:** Rascunho · **Responsável:** Francisco · **Última revisão:** 2026-12-03

Como se mede o desempenho do produto com carga (EV-06, #76), contra o [NFR-04](../sprint-a/08-nfrs.md): p95 dos endpoints síncronos ≤ 500 ms com 20 utilizadores em simultâneo, p95 da resposta do assistente ≤ 5 s e p95 entre o registo e a sugestão gravada ≤ 60 s.

## O que está feito

- Guião de carga em [`perf/journey.js`](../../perf/journey.js), para o [k6](https://k6.io). Cada utilizador virtual faz a jornada que já existe:
  1. abre a página inicial;
  2. regista uma perda pelo formulário e lê o registo;
  3. descreve a perda ao assistente em duas mensagens, com pausas como as de uma pessoa a escrever.
- Os limites do NFR-04 são thresholds do k6: o comando termina com erro se algum falhar. Um pedido com erro também conta, e o limite é menos de 1 % de erros.
- Dois cenários:
  - `nfr` (o padrão): 20 utilizadores durante 2 minutos, o que o NFR-04 pede;
  - `capacity`: sobe até 20, 50 e 100 utilizadores, para o relatório dizer até onde o ambiente aguenta.
- Só dados sintéticos: as perdas criadas acabam em "(teste de carga)", para se poderem apagar depois.

## Como correr

Com o `docker compose` a correr (ou contra o ambiente de produção):

```sh
k6 run perf/journey.js
k6 run -e SCENARIO=capacity perf/journey.js
k6 run -e API_URL=https://... -e WEB_URL=https://... perf/journey.js
```

O resumo completo fica em `perf/results/<data>-<cenário>.json`. No ecrã aparece o p95 de cada tipo de pedido, com OK ou FALHA.

Para apagar as perdas criadas pelo teste:

```sql
DELETE FROM cases.lost_item_reports WHERE description LIKE '%(teste de carga)';
```

## O que falta

| Falta | Porquê | Depende de |
|---|---|---|
| Medir o p95 entre o registo e a sugestão gravada (≤ 60 s) | Os registos ainda não publicam eventos para o worker, por isso ainda não há sugestões | US-12 (#42) e US-14 (#44) ligadas aos eventos (EN-04) |
| Juntar as notificações e o balcão à jornada | Os endpoints ainda não estão na `main` | US-18 (#48), US-20 (#50) |
| Correr no ambiente de produção e guardar os resultados aqui | O ambiente de produção ainda não existe | EN-03 (#62) |
| Dizer onde está o gargalo, com as métricas da api e do worker durante o teste | As métricas ainda não estão na `main` | EN-06 (#65) |

## Resultados

Ainda sem resultados no ambiente de produção.

Ensaio do guião a 2026-12-03, num portátil de desenvolvimento, só para confirmar que funciona: 20 utilizadores durante 30 s, p95 de 43 ms nos endpoints síncronos e 0 % de erros. O worker estava sem modelo (modo degradado), por isso o tempo do assistente desse ensaio não conta para o NFR-04.
