# ADR-002: Dois componentes de backend: API (serviço de casos) e worker de IA

**Estado:** Aceite · **Data:** 2026-10-31 · **Decidido por:** Equipa, 2026-11-01 (já implementado no walking skeleton)

## Contexto

O enunciado (6.2) pede pelo menos dois componentes de backend com deploy independente, ou um monólito modular com uma justificação convincente. O [walking skeleton](../sprint-a/13-walking-skeleton.md) já tem dois: a **API** (NestJS + Prisma, com a base de dados) e o **worker** (NestJS, que conduz a conversa do assistente com o modelo local do [ADR-001](ADR-001-modelo-de-linguagem-local.md) e não acede à base de dados).

No Sprint B entra a correspondência (US-11 a US-13), que também usa o modelo de linguagem, é lenta e pode falhar. Os detalhes privados nunca podem chegar ao modelo (US-15, T-05).

## Alternativas consideradas

| Alternativa | Prós | Contras |
|---|---|---|
| Monólito modular (juntar a API e o worker) | Um só deploy; menos configuração | A lentidão ou falha do modelo ficaria no mesmo processo das confirmações e entregas. A separação dos dados privados seria só convenção. O enunciado exige justificação forte |
| **API + worker de IA (o assistente e a correspondência no mesmo worker)** | Já existe no skeleton. Tudo o que usa o modelo fica num sítio, sem acesso aos dados privados. Se o worker falhar, o formulário, o registo de objetos e a entrega continuam | O worker passa a ter duas responsabilidades (conversa síncrona e correspondência assíncrona) |
| API + worker do assistente + worker de correspondência | Cada worker escala à parte | Três componentes para 5 pessoas e 3 sprints; os dois workers usariam o mesmo modelo e o mesmo Ollama |

## Decisão

Manter **dois componentes**, como no skeleton:

- **API (serviço de casos):** utilizadores e papéis, perdas, objetos encontrados, locais de entrega, confirmações no balcão, entregas, notificações e auditoria. É a única que acede ao schema `cases` e a única chamada pela aplicação web.
- **Worker de IA:** dois módulos.
    - **Assistente:** HTTP síncrono, chamado pela API (já existe). Sem estado e sem base de dados.
    - **Correspondência:** consome eventos (ver [ADR-005](ADR-005-comunicacao-assincrona.md)), calcula candidatos, pontua com o modelo ou com regras e publica `MatchSuggested`. É o único que acede ao schema `matching`.

## Consequências

- A jornada principal não depende do modelo: sem ele, o assistente faz perguntas fixas e a correspondência usa regras (NFR-03).
- Se o worker inteiro falhar, o formulário (US-31) continua a registar perdas e os eventos ficam na fila até o worker voltar (NFR-03).
- As sugestões chegam com atraso (consistência eventual). Como só o vigilante as vê e as revê antes de avisar o dono, isso não afeta o membro.
- Se a correspondência precisar de escalar à parte, o módulo pode sair para um terceiro componente sem mudar os contratos dos eventos.
