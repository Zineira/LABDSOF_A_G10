# Plano de testes

**Estado:** Em revisão · **Responsável:** Leonardo Gomes (F3) · **Última revisão:** 2026-12-31

Que tipos de testes usamos, porquê, e o que fica por testar. É o EV-10 do [backlog](../sprint-a/09-product-backlog.md) e responde ao requisito de testes unitários, de integração e E2E do [âmbito do Sprint B](../sprint-a/10-next-sprint-scope.md). O que cada história tem de trazer está na [Definition of Done](../governance/definition-of-done.md) (SB-05); este documento explica essa regra e o resto da estratégia.

## Como escolhemos

- **Muitos testes unitários, menos de integração, poucos E2E.** Os unitários são rápidos e dizem logo onde está o erro; os E2E apanham o que só falha com tudo ligado, mas são lentos e partem com mudanças de interface. Por isso, uma regra testa-se no unitário, e o E2E só confirma que a jornada principal funciona.
- **Nos testes de integração da api, a infraestrutura é real e os outros serviços não.** Os testes usam o PostgreSQL e o RabbitMQ, como em produção, e o Mailpit no lugar do fornecedor de email. É na ligação a estes serviços que esperamos os erros mais prováveis (queries, migrações, outbox e retries), e um mock escondia-os; é uma expectativa nossa, não uma medição. Só se simula uma falha destes serviços quando é isso que se testa, como o broker em baixo no outbox. O worker e o modelo de linguagem são substituídos (como em `chat.e2e-spec.ts`), porque aí testa-se a api; o worker testa-se à parte. As outras fatias, enquanto não entregam, entram como stub (regra 3 da [divisão por fatias](../sprint-a/09-product-backlog.md#divisão-por-fatias-verticais)). No CI o modelo fica desligado, o que testa também o modo sem IA.
- **Conta o que corre no CI.** Um PR de código só entra com o CI verde (NFR-07, [Convenções de Git](../governance/git-workflow.md)), por isso só um teste no CI protege a `main`. As exceções são as avaliações que não fazem sentido em cada PR (IA, carga, usabilidade e acessibilidade), que têm o seu próprio guião e relatório.

## Tipos de testes

| Tipo | O que cobre | Ferramenta e onde | Quando corre | Dono | Estado |
|---|---|---|---|---|---|
| Estático | Erros de tipos no código (no build), lint e dependências com vulnerabilidades altas ou críticas (T-17) | TypeScript, oxlint (api e worker), ESLint (web), `pnpm audit` | Cada PR (CI) | Todos | Existe |
| Unitário | A lógica de cada módulo: regras de negócio, validações, cálculos, formatos | Vitest, `src/**/*.spec.ts` na api e no worker (`pnpm test`) | Cada PR (CI) | Cada fatia | Existe |
| Páginas do web | O que uma página mostra para um endereço e uma resposta da api, e para onde a ação do formulário leva a pessoa. A primeira é a confirmação depois de validar ou rejeitar uma sugestão (EN-23, #251) | Vitest, sem outra ferramenta: a página corre no servidor com `react-dom/server`, a api é substituída e o teste lê o HTML. `apps/web/{app,lib}/**/*.spec.{ts,tsx}` (`pnpm test`) | Cada PR (CI) | Cada fatia | Existe para uma página |
| Integração | Os endpoints e os consumidores da api contra o PostgreSQL, o RabbitMQ e o Mailpit, incluindo os pedidos que têm de ser recusados | Vitest e supertest, `apps/api/test/*.e2e-spec.ts` (`pnpm test:e2e`) | Cada PR (CI) | Cada fatia | Existe. Os pedidos recusados já têm testes: sem sessão (`401`), por papel (`403`) nos objetos encontrados e por dono (`403`) nas notificações. Um membro também não vê a perda de outro (`lost-items.e2e-spec.ts`) |
| Contrato | As respostas da api cumprem o OpenAPI e os eventos cumprem o seu JSON Schema | `code/contracts/` (EN-07, #188) | Cada PR (CI) | F1 (Lourenço), e cada fatia nos seus contratos | Existe |
| Containers | As imagens constroem, os serviços arrancam e ficam *healthy*, e a jornada básica responde sem o modelo | `docker compose up --wait` e smoke test, job "Imagens e arranque em containers" | Cada PR (CI) | F5 | Existe |
| Recuperação | O backup repõe-se numa base de dados à parte, com as mesmas linhas (NFR-09) | `test-restore.sh` (EN-11), no mesmo job | Cada PR (CI) | F5 | Existe |
| Dados pessoais | Nenhum dado pessoal no prompt nem nas perguntas do modelo (T-05), nos logs nem nos eventos (T-13), como pede a NFR-02 | Unitário no worker para o prompt (`privacy/personal-data.spec.ts`); integração na api para os logs e os eventos (`apps/api/test/personal-data.e2e-spec.ts`) | Cada PR (CI) | F4 (prompt) e F5 (logs e eventos) | Existe |
| E2E | A jornada principal da perda à entrega, pelas cinco fatias e sem stubs (EN-09, #68): perda, objeto, sugestão, validação, aviso, possível correspondência, caso no balcão, posse, entrega e perda resolvida | Pela api, com a base de dados e o bus verdadeiros (`apps/api/test/journey.e2e-spec.ts`). O worker não corre: a sugestão entra como ele a publica (`MatchSuggested`). O browser fica para o Sprint C | Cada PR (CI) | F1 (Lourenço) | Existe (pela api) |
| Avaliação da IA | Extração, correspondência e casos adversos, com IA e só com as regras (baseline), sobre o dataset sintético (EV-01) | Dataset em `eval/dataset/` e relatório EV-02 ([doc 11](../sprint-a/11-responsible-ai.md#abordagem-de-avaliação)) | À mão, no Sprint C (EV-02) | F5 (dataset) e F4 (relatório) | Dataset existe; relatório no Sprint C |
| Carga | p95 da NFR-04 com 20 utilizadores em simultâneo | k6, `perf/journey.js` (EV-06, [desempenho](09-desempenho-e-escalabilidade.md)) | À mão: com o `docker compose` e, quando existir, no ambiente de produção (EN-03); o relatório é do Sprint C | F5 | Guião existe; relatório no Sprint C |
| Usabilidade e acessibilidade | Tarefas com utilizadores reais e WCAG 2.1 AA | Sessões com membros da comunidade, um deles a fazer de vigilante (EV-03); axe ou Lighthouse e revisão manual (EV-04) | À mão, no Sprint C | F1 | Por fazer |

Os testes de integração da api ficam em ficheiros `*.e2e-spec.ts`, o nome que o NestJS usa por omissão. Testam a api por HTTP, ou os seus módulos com a infraestrutura real (como os eventos), mas sem o browser e sem o web: neste documento são testes de integração, e E2E são só os da jornada no browser.

## O que cada história traz

A regra está na [Definition of Done](../governance/definition-of-done.md). Na prática:

| A história… | Traz |
|---|---|
| Tem lógica (uma regra, uma validação, um cálculo) | Testes unitários dessa lógica, com os casos-limite e os casos que devem falhar |
| Cria ou muda um endpoint da api | Testes de integração contra a base de dados: o caso que funciona, os pedidos inválidos (`400`) e os recusados por papel e por dono do recurso (`403`/`404`, NFR-01, T-07) |
| Consome um evento | Na api, teste de integração do consumidor; no worker, testes unitários do handler (ver [O que fica por testar](#o-que-fica-por-testar)). Nos dois, o evento repetido tem de ser ignorado ([ADR-005](../adr/ADR-005-comunicacao-assincrona.md)) |
| Expõe uma API ou publica um evento usado por outra fatia, ou usa os de outra | O contrato atualizado em `code/contracts/` e o teste de contrato |
| Muda uma página do web | Um teste da página quando ela decide o que mostrar (uma confirmação, um erro, um papel sem acesso); uma página que só mostra dados não precisa (ver [O que fica por testar](#o-que-fica-por-testar)). Se a página faz parte da jornada principal, o passo entra no E2E da EN-09 |
| Precisa de dados para funcionar | Os dados no seed da fatia, que o seed da jornada (EN-16) junta |

**Convenções:**

- O nome do teste diz o comportamento, em inglês, como no resto do código: `it('rejects a decision without a reason')`.
- Cada teste de integração cria os seus dados com IDs únicos e não depende da ordem nem de outros testes.
- Nos testes nunca entram dados pessoais reais: só dados inventados, como no dataset de avaliação.
- Os ficheiros iguais na api e no worker (logs, eventos, métricas) têm o mesmo teste nos dois.

## Evidência

Cada execução do CI publica os resultados dos testes e a cobertura (EV-12). Para os ver:

1. Abrir as [execuções do CI na `main`](https://github.com/Zineira/LABDSOF_A_G10/actions/workflows/ci.yml?query=branch%3Amain) e escolher uma. Num PR, abrir o check "Lint, build e testes" e depois "Summary".
2. No fim da página está o resumo: quantos testes passaram, falharam ou não correram, por tipo e por aplicação, e a cobertura por módulo.
3. O artefacto `evidencia-de-testes` traz o resultado de cada teste (JSON e JUnit) e o relatório de cobertura linha a linha (`coverage/index.html`). Fica guardado 14 dias. O espaço para artefactos é partilhado por toda a conta do GitHub: se estiver cheio, o artefacto não sai, mas o resumo sim, e também está no log do passo "Resumo dos testes e da cobertura".

O resumo e o artefacto saem também quando um teste falha. Os testes dos containers e da reposição do backup não entram na contagem: o resultado deles é o do job "Imagens e arranque em containers".

**Resultado a 2026-12-27** ([execução do PR #296](https://github.com/Zineira/LABDSOF_A_G10/actions/runs/52128391982)): os 579 testes passaram (425 da api e 154 do worker). A cobertura das regras de negócio da api é de 97,9% das linhas e 83,3% dos ramos, acima dos 70% da NFR-07. Só com os testes unitários são 57,3% das linhas.

**O que a cobertura mede.** As pastas de `apps/api/src` com regras de negócio: `auth`, `cases`, `chat`, `found-items`, `lost-items`, `notifications`, `privacy`, `spaces` e `suggestions`. Ficam de fora os controllers e os módulos do NestJS, que só ligam as peças, e a infraestrutura (eventos, email, logs e métricas). Junta os testes unitários e os de integração, porque muitas regras dos serviços só se testam contra a base de dados. O alvo é 70% das linhas (NFR-07) e, por agora, só informa: não bloqueia o merge. A lista está em `code/apps/api/vitest.coverage.ts`.

Uma linha coberta é uma linha que um teste executou, não uma regra bem verificada. Por isso, a cobertura serve para encontrar o que ninguém testa, e a revisão do PR continua a ver se os testes verificam o que interessa.

## O que fica por testar

Escolhas conscientes, com o risco que aceitamos e como o reduzimos:

| O quê | Porquê não | Risco | Como o reduzimos |
|---|---|---|---|
| As outras páginas do web e o que só acontece no browser (cliques, foco, mensagens que aparecem sem recarregar) | Só a página das possíveis correspondências tem testes (EN-23). O tempo foi para a jornada a funcionar; as regras estão na api, e o web (cerca de 3400 linhas) mostra e envia os dados | Uma página parte sem o CI dar por isso | O build e o lint do web em cada PR; o smoke test dos containers abre a página de login; a revisão de usabilidade (EV-03). O E2E da jornada (EN-09) passa pela api e não abre as páginas |
| Integração do worker com o RabbitMQ | O worker tem testes contra a base de dados (`projection-store.e2e-spec.ts`), mas não contra o RabbitMQ | Um consumidor do worker falha só com o broker real | O código do bus é igual nos dois e tem testes de integração na api; o smoke test dos containers fala com o worker pelo `/chat`. O E2E da EN-09 não corre o worker |
| Respostas do modelo de linguagem no CI | O modelo pesa cerca de 2 GB e é lento; o CI corre sem ele | Uma mudança no prompt piora a extração ou a correspondência | A avaliação offline com o dataset (EV-02, Sprint C); no CI testa-se o esquema das respostas e o modo sem IA |
| Desempenho em cada PR | Um teste de carga demora minutos, e os números do CI variam com a máquina que calha | Uma alteração deixa um endpoint lento | As métricas de latência (EN-06) e o teste de carga (EV-06, Sprint C) |
| Envio de email real | No CI e em desenvolvimento usa-se o Mailpit | O fornecedor de email recusa ou atrasa mensagens | O Mailpit testa o formato e o envio por SMTP. O fornecedor real ainda não está decidido ([doc 07](../sprint-a/07-operating-costs.md)); quando estiver, verifica-se no ambiente de produção |
| Outras falhas de infraestrutura | Simulamos o broker em baixo (um publisher que falha no outbox e um canal fechado no bus) e testamos a reposição do backup, mas não a base de dados em baixo durante pedidos nem várias instâncias da api | Comportamento inesperado numa falha que não ensaiámos | O `/health` da api falha sem base de dados (EN-06), por isso a falha vê-se logo. A demonstração de modo degradado (EN-08) ensaia a IA e o email em baixo, não a base de dados |
| Browsers e telemóveis | Não há uma matriz de browsers no CI | A interface parte num browser menos comum | Os testes de usabilidade e a revisão de acessibilidade (EV-03, EV-04) |

## Pontos em aberto

1. **A cobertura bloqueia o merge?** O CI já a mede e mostra (ver [Evidência](#evidência)), mas só informa. Falta decidir na retrospetiva se um valor abaixo de 70% passa a bloquear.
2. **A ferramenta dos E2E.** No Sprint B, a EN-09 (#68) testa a jornada pela api, no job de testes, com a base de dados e o RabbitMQ do CI e sem stubs. Falta o browser e o worker: no Sprint C, decidir a ferramenta (por exemplo, Playwright) e correr o web, a api e o worker juntos, como no job dos containers.
3. **Testes do web.** A EN-23 criou os primeiros. Falta a equipa decidir se a regra da tabela acima passa para a DoD, que hoje não pede testes a uma página do web.
4. **Alertas médios e baixos de dependências.** O CI corre `pnpm audit --audit-level high` e só falha com vulnerabilidades altas ou críticas; os alertas médios e baixos do Dependabot passam. Proposta, a confirmar pela equipa:
   - Cada alerta médio ou baixo aberto passa a uma issue, com o alerta, a dependência que o traz e a versão corrigida.
   - Médio: corrige-se no sprint em que aparece. Baixo: corrige-se quando houver uma versão corrigida que não parta o build nem os testes; até lá, a issue diz por que razão se aceita e quando se revê.
   - Se a dependência que o traz fixa a versão vulnerável, usa-se um `override` no `code/pnpm-workspace.yaml`, com um comentário que diz quando tirá-lo (como no `effect` e no `minimatch`, #258).
   - Os alertas abertos reveem-se na revisão do sprint.
