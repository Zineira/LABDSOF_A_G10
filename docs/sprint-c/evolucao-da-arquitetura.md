# Evolução da arquitetura

**Estado:** Rascunho · **Responsável:** Nuno Oliveira (F2) · **Última revisão:** 2026-12-31

Este documento responde à EV-08 (#78). Conta como a arquitetura mudou desde o walking skeleton do Sprint A até ao fim do Sprint C, e porquê, e diz em que estado fica cada ADR. A arquitetura atual está no [doc 05](../sprint-a/05-architecture-and-technology.md) e o modelo de domínio no [doc 04](../sprint-a/04-domain-model.md). Foi escrito a 2026-12-31, com a `main` de 2026-12-30 e os PRs do Sprint C ainda em review, que estão assinalados. É revisto no fim do sprint (2027-01-03).

## Ponto de partida: o walking skeleton

O walking skeleton entrou na `main` a 2026-10-30 (#86). Ligava os componentes que o desenho do Sprint A previa, mas só o suficiente para provar que comunicavam: a web em Next.js, a api em NestJS com o Prisma e o PostgreSQL, e o worker com o assistente de conversa a usar o modelo local no Ollama ([ADR-001](../adr/ADR-001-modelo-de-linguagem-local.md)). O CI já corria o lint, o build e os testes.

Faltava quase tudo o que o desenho tinha à volta destes componentes. Não havia login nem papéis, por isso qualquer pessoa lia um registo pelo identificador. Não havia broker, e o worker não tinha base de dados. O assistente registava também objetos encontrados, o que parecia contrariar a decisão FB-01 de os membros nunca verem o inventário ([ADR-009](../adr/ADR-009-sem-catalogo-e-confirmacao-no-balcao.md)). As limitações estão no [doc 13 do Sprint A](../sprint-a/13-walking-skeleton.md#limitações).

## Sprint B: a jornada principal

O Sprint B construiu a jornada principal, do registo da perda à entrega no balcão. A arquitetura ficou como o Sprint A a tinha desenhado, e as mudanças foram sobretudo as peças que o skeleton ainda não tinha. As mais importantes foram as seguintes:

- **Eventos com outbox e RabbitMQ** (EN-04, [ADR-005](../adr/ADR-005-comunicacao-assincrona.md)). A api grava o evento na mesma transação que os dados, e um processo publica-o depois. Assim, um evento nunca se perde quando o broker está em baixo, e a api não espera pelo worker para responder.
- **Uma base de dados por componente, dentro da mesma instância** (EN-13, EN-14, [ADR-004](../adr/ADR-004-base-de-dados.md)). O esquema do Prisma passou a ter um ficheiro por fatia, e o worker ganhou o schema `matching`, com um utilizador que não lê o schema da api. Antes, a projeção do worker ficava em memória e perdia-se a cada reinício.
- **Login simulado com papéis** (US-01, US-02, [ADR-007](../adr/ADR-007-autenticacao.md)). A api recebe um token assinado com o papel, e cada endpoint diz que papéis o podem usar. Um teste verifica, endpoint a endpoint, que só os papéis permitidos passam.
- **O aviso só depois da validação** (US-14, US-17). O evento `SuggestionValidated` é consumido pelas notificações e não pelo worker, porque o dono só pode ser avisado depois de o vigilante validar (FB-01). Um índice único garante uma só sugestão validada por objeto.
- **Contratos verificados no CI** (EN-07). O OpenAPI marca cada operação como `planned` ou `implemented`, e o CI falha se uma operação implementada não tiver teste ou não existir. Foi a forma de as cinco fatias integrarem sem se esperarem umas às outras.
- **Operação** (EN-05, EN-06, EN-03, EN-11). Logs em JSON com correlation ID, `/health` e `/metrics`, deploy automático da `main` num servidor de demo com o Caddy à frente, e backup da base de dados com reposição testada no CI.

A tabela completa, com o porquê de cada mudança, está em [O que mudou no Sprint B](../sprint-a/05-architecture-and-technology.md#o-que-mudou-no-sprint-b), no doc 05.

## Sprint C: segurança, privacidade e operação

O Sprint C não mudou os componentes nem a forma como comunicam. Acrescentou regras à api e serviços de operação à volta dela, sobretudo em resposta à revisão de segurança de 2026-12-06 e às ameaças do [doc 12](../sprint-a/12-security-and-privacy.md). A tabela seguinte diz o que mudou, porquê e onde está. As linhas marcadas «em review» ainda não estavam na `main` a 2026-12-31.

| Mudança | Porquê | Onde |
| --- | --- | --- |
| O servidor da demo pede uma credencial partilhada antes de qualquer página, e não deixa abrir as páginas num iframe | Qualquer pessoa na internet entrava como vigilante ou administrador (T-11) | #292, [deploy](../sprint-b/11-deploy-no-servidor-de-demo.md) |
| O CI publica os resultados dos testes e a cobertura da api | Mostrar a evidência dos testes em cada PR | #296 |
| Auditoria das ações sensíveis, numa tabela em que a base de dados só aceita linhas novas | A regra 14 do doc 04 e o abuso interno (T-08, T-09). A regra fica num trigger, e não no código, para valer também para quem se ligue diretamente à base de dados | US-03 (#33), em review, [auditoria](auditoria-das-acoes-sensiveis.md) |
| Fotos dos objetos guardadas na base de dados, só para o vigilante e o administrador | As fotos podem mostrar documentos ou caras (T-04). Na base de dados seguem as mesmas regras de acesso e o mesmo backup que o objeto | US-08.2 (#126), em review, [ADR-010](../adr/ADR-010-fotos-na-base-de-dados.md), [fotos](fotos-dos-objetos.md) |
| Limites contra abuso por IP e por pessoa, no assistente, nas perdas e no balcão. A web passa à api o IP de quem abriu a página | Cada resposta do assistente ocupa o processador 16 a 30 s, e bastavam poucas pessoas para o serviço parar (T-10, T-19) | US-23 (#298) |
| Uma tarefa da api aplica os prazos de retenção a cada 6 horas | Os objetos por reclamar e os dados pessoais de casos antigos ficavam para sempre (doc 12) | US-25 (#299). As fotos também saem nestes prazos (US-08.2) |
| Prometheus e Grafana no Docker Compose, com o dashboard de operação | Os SLIs do NFR-06 e a demonstração de resiliência (EN-19) | EN-10 (#293) |

Duas mudanças ficaram para depois do Sprint C e estão na [dívida técnica](limitacoes-e-divida-tecnica.md#dívida-técnica): a api continua a ligar-se com o utilizador administrador do PostgreSQL, e «Sair» ainda não invalida o token (#256).

## Estado dos ADRs

Cada ADR foi revisto contra o código da `main`. A tabela seguinte diz o estado de cada um a 2026-12-31 e o que mudou desde o Sprint A.

| ADR | Estado | O que mudou |
| --- | --- | --- |
| [ADR-001](../adr/ADR-001-modelo-de-linguagem-local.md) Modelo local | Aceite | Mantém-se. A latência no processador fica acima do NFR-04 (#223), e os limites da US-23 protegem o modelo |
| [ADR-002](../adr/ADR-002-fronteiras-do-backend.md) api e worker | Aceite | Mantém-se. O worker ganhou base de dados própria no Sprint B |
| [ADR-003](../adr/ADR-003-cliente-e-stack.md) Next.js e NestJS | Aceite | Mantém-se. As imagens das fotos também passam pela web, para o browser nunca falar com a api |
| [ADR-004](../adr/ADR-004-base-de-dados.md) PostgreSQL e Prisma | Aceite | Falta o utilizador próprio da api, que passa para depois do Sprint C |
| [ADR-005](../adr/ADR-005-comunicacao-assincrona.md) RabbitMQ e outbox | Aceite | Implementado no Sprint B. Juntar uma foto, de propósito, não publica nenhum evento |
| [ADR-006](../adr/ADR-006-integracao-externa.md) Simulador do catálogo | Aceite | Implementado no Sprint B. O registo do objeto ainda não usa o catálogo (#225) |
| [ADR-007](../adr/ADR-007-autenticacao.md) Login simulado | Aceite | Implementado no Sprint B. No Sprint C, o servidor da demo ficou atrás de uma credencial (#292). Falta invalidar o token ao sair (#256) |
| [ADR-008](../adr/ADR-008-deployment-e-ci-cd.md) Docker Compose e GitHub Actions | Aceite | O Compose ganha o Prometheus e o Grafana (#293) |
| [ADR-009](../adr/ADR-009-sem-catalogo-e-confirmacao-no-balcao.md) Sem catálogo para os membros | Aceite | Mantém-se. As fotos seguem a mesma regra que os detalhes privados |
| [ADR-010](../adr/ADR-010-fotos-na-base-de-dados.md) Fotos na base de dados | Proposto | Novo no Sprint C, para aceitar na review do PR da US-08.2 |

## Vistas e diagramas

As vistas do doc 05 e o modelo do doc 04 foram comparados com o código. A lista seguinte diz o que foi corrigido e o que fica para quando os PRs em review entrarem:

- o `AuditEntry` do doc 04 e do `04-domain-model.puml` passou a ter os campos da tabela `audit_log`: a ação, o ator e o papel, o objeto, o registo e um pormenor;
- o diagrama de deployment já tem o Prometheus e o Grafana, que entraram com o #293;
- o proxy (Caddy) do servidor da demo continua sem aparecer no diagrama de deployment, como o doc 05 já diz.

As fontes dos diagramas estão em [`docs/diagrams/`](../diagrams/).
