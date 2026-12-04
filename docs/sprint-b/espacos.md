# Catálogo de espaços

**Estado:** Rascunho · **Responsável:** Lourenço Mendes · **Última revisão:** 2026-12-03

Como funciona a escolha do local da perda a partir do catálogo de espaços do ISEP (US-30, #60), e como testar as falhas. É a integração externa do Sprint 2.

## Como funciona

```mermaid
flowchart LR
    web["web<br/>formulário de perda"] -->|"GET /spaces"| api["api<br/>cache"]
    api -->|"GET /spaces, timeout 2 s"| sim["spaces-sim<br/>simulador do sistema do ISEP"]
```

- **O simulador** (`code/simulators/spaces`) faz de sistema do ISEP, a que não temos acesso. Os espaços em `spaces.json` são de exemplo, não o catálogo real.
- **A api** pede a lista ao simulador e guarda-a durante `SPACES_CACHE_TTL_MS` (5 minutos por omissão). Nesse tempo não volta a chamar o simulador.
- **Se o simulador falhar**, a api usa a última lista boa, mesmo antiga. **Se nunca tiver recebido nenhuma**, responde 503.
- **A web** mostra a lista de edifícios e salas. Sem lista, mostra um campo de texto livre: o registo da perda nunca falha por causa do catálogo.
- O header `X-Spaces-Source` da resposta diz se a lista veio do simulador (`live`) ou da cache (`cache`).
- O `GET /spaces` é público (`@Public()`): a lista de salas não é informação sensível, e o formulário pede-a antes de haver sessão.

**Local aproximado:** uma sala dá um local exato; só o edifício, mais do que uma sala, ou um local escrito em "Outro local" dão um local aproximado. A perda guarda os códigos em `locations` (`["B201", "B202"]`, ou `["B"]` só com o edifício) e a marca em `approximateLocation` (US-31), e é isso que vai no evento `LostItemReported` para a correspondência.

| Variável | Onde | Para quê |
|---|---|---|
| `SPACES_URL` | api | Endereço do simulador (`http://spaces-sim:4000` no Docker, `http://localhost:4000` fora) |
| `SPACES_CACHE_TTL_MS` | api | Quanto tempo a lista fica em cache. Na demo, 10000 (10 s) mostra as falhas mais depressa |
| `SPACES_TIMEOUT_MS` | api | Quanto tempo a api espera pelo simulador (2000 por omissão) |
| `SIM_FAILURE_RATE` | simulador | Fração dos pedidos que falham com 503 (0 a 1) |
| `SIM_DELAY_MS` | simulador | Atraso de cada resposta, em ms |

## Arrancar localmente

Com o Docker Desktop aberto, na pasta `code`, em três terminais:

```powershell
# Terminal 1: base de dados, broker e simulador
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d db rabbitmq spaces-sim
pnpm --filter api exec prisma migrate deploy

# Terminal 2: api
pnpm --filter api start:dev

# Terminal 3: web
pnpm --filter web dev
```

A web fica em http://localhost:3000 e a lista em http://localhost:3001/spaces.

## Testar as falhas

Para ver as falhas sem esperar 5 minutos, pôr `SPACES_CACHE_TTL_MS=10000` no `.env` e reiniciar a api. Os pedidos à api fazem-se no terminal 1 com `curl.exe -i http://localhost:3001/spaces`.

| # | Passos | O que se vê |
|---|---|---|
| 1 | Reiniciar a api e fazer um pedido | `200`, `X-Spaces-Source: live` |
| 2 | Repetir o pedido logo a seguir | `200`, `X-Spaces-Source: cache`: a api não chamou o simulador |
| 3 | `docker compose stop spaces-sim`, esperar que a cache expire e fazer um pedido | `200`, `X-Spaces-Source: cache`; no log da api, `Catálogo de espaços indisponível, a usar a cache` |
| 4 | Com o simulador parado, reiniciar a api e fazer um pedido | `503`; no log da api, `... e sem cache` |
| 5 | Abrir http://localhost:3000 | Em vez da lista, o campo "Onde o perdeste?"; a perda regista-se na mesma |
| 6 | `docker compose start spaces-sim` e recarregar a página | A lista volta |
| 7 | `$env:SIM_FAILURE_RATE="0.5"; docker compose up -d spaces-sim` e `docker compose logs -f spaces-sim` | Metade dos pedidos ao simulador falham com `503 (falha simulada)` |

No browser, o header vê-se em `F12` → **Network** → pedido `spaces` → **Response Headers**. O Network tem de estar aberto antes do pedido, senão o `F5` já faz um segundo pedido, que vem da cache.

## Testes automáticos

- `apps/api/src/spaces/*.spec.ts`: a cache, a falha com cache, a falha sem cache e as respostas inválidas do simulador.
- `apps/api/test/spaces.e2e-spec.ts`: arranca o simulador real e verifica a api com ele a funcionar, desligado e sem nunca ter respondido.
