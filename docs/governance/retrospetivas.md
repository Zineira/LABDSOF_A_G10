# Retrospetivas

**Estado:** Em curso · **Responsável:** Leonardo Gomes (Scrum Master) · **Última revisão:** 2026-12-27

## Como fazemos a retrospetiva

Seguimos o [Scrum Guide](https://scrumguides.org/scrum-guide.html#sprint-retrospective) e o resumo da [Scrum.org](https://www.scrum.org/resources/what-is-a-sprint-retrospective).

| | |
|---|---|
| Objetivo | Planear formas de aumentar a qualidade e a eficácia da equipa |
| Quando | É o último evento do sprint, logo a seguir à review |
| Duração | No máximo 3 horas, o limite do Scrum Guide para um sprint de um mês |
| Quem | A equipa toda. O Scrum Master conduz, no Discord |
| O que se inspeciona | As pessoas, as interações, os processos, as ferramentas, a [Definition of Ready](definition-of-ready.md) e a [Definition of Done](definition-of-done.md). Também os pressupostos que nos enganaram, e porquê |
| Perguntas | O que correu bem? Que problemas tivemos, e resolvemo-los ou não? O que nos comprometemos a melhorar no próximo sprint? |
| Resultado | As melhorias com mais impacto entram como issues no sprint seguinte, cada uma com responsável. As mudanças às regras ficam na tabela de alterações da [metodologia](methodology.md#avaliação-da-metodologia), da DoR ou da DoD, com a data |
| Verificação | A retrospetiva seguinte começa por ver se cada ação foi feita e se resolveu o problema |

Cada retrospetiva fica registada aqui, numa secção própria. Primeiro vêm os factos: números do repositório e do board, tirados por script. Depois vêm as respostas às três perguntas e as ações, com a issue de cada uma. Os factos vêm dos dados, e o que manter e o que mudar é decidido pela equipa.

## Sprint A (2026-09-15 a 2026-11-01)

Registo da SA-19 (#249). A equipa confirma o que manter e as ações na retrospetiva de 2026-12-06.

### Factos

| | Sprint A |
|---|---|
| Entregas | As 20 issues da iteração Sprint A estão em Done, com o walking skeleton (EN-01) |
| Issues | 87 criadas, todas entre 27/10 e 1/11, 75 delas a 29/10 |
| PRs com merge | 31, todos entre 28/10 e 1/11, 23 deles no último dia |
| Commits na `main` | 107 dos 109 na última semana (26/10 a 1/11) |
| Revisão dos PRs | 26 dos 31 PRs aprovados por outro membro, 10 deles com comentário na aprovação |
| Pontos | 40 estimados e cerca de 92 na realidade ([01-reestimativa-do-sprint.md](../sprint-b/01-reestimativa-do-sprint.md#o-que-o-sprint-a-nos-ensinou)) |
| Feedback dos docentes | FB-01 (12/10, segurança do fluxo) e FB-02 (review: as issues foram o ponto mais criticado), em [investor-feedback.md](../feedback/investor-feedback.md) |

### O que correu bem

- **Entregámos o que o Sprint 1 pedia.** As 20 issues da iteração estão em Done, incluindo o walking skeleton da web à base de dados.
- **O feedback dos docentes virou decisão no próprio sprint.** O FB-01 (12/10) mudou o desenho: quem perdeu um objeto nunca vê os objetos encontrados, e a posse confirma-se no balcão ([ADR-009](../adr/ADR-009-sem-catalogo-e-confirmacao-no-balcao.md)).
- **A investigação usou dados reais.** Houve 41 respostas ao inquérito e uma chamada com o Bloco B, com a regra de não registar evidência inventada ([investigação](../research/README.md)).
- **Trabalhámos por branch e PR desde o início,** com aprovação de outro membro em 26 dos 31 PRs.
- **O uso de IA ficou registado desde o início** (21 linhas no Sprint A, em [ai-usage.md](../ai-usage.md)).

### Que problemas tivemos

A última coluna diz se o problema ficou resolvido no Sprint B. Os números do Sprint B vêm do repositório e do board a 2026-12-06.

| Problema | Evidência | O que se inspeciona | Resolvido no Sprint B? |
|---|---|---|---|
| O trabalho entrou todo no fim | Os 31 PRs entraram nos últimos 5 dias, 23 deles no último; 107 dos 109 commits são da última semana | Processos | Não. Os 78 PRs do Sprint B entraram todos a partir de 1/12, e 228 dos 231 commits são da última semana |
| O board registava o trabalho em vez de o planear | 75 das 87 issues foram criadas no mesmo dia (29/10), no fim do sprint (FB-02) | Ferramentas e processos | Em parte. Desde a reestruturação de 1/12 (SB-06, SB-07), o board acompanha o trabalho |
| Estimativas muito abaixo do trabalho | 40 pontos estimados e cerca de 92 na realidade. O EN-01 tinha 5 pontos, deu 13 e devia ter sido dividido | Processos | Sim. A equipa reestimou o Sprint B a 1/12, e fez 140 dos 150 pontos planeados |
| Aprovações que não dizem o que foi verificado | 16 dos 26 PRs aprovados não têm comentário na aprovação | Interações | Não. No Sprint B, 32 dos 75 PRs aprovados também não têm |
| A DoD não obrigava a escrever testes | «Os testes passam» não obrigava a escrevê-los | DoD | Sim. Desde 2/12, cada história traz os seus testes (SB-05, #141) |

Pressuposto a confirmar pela equipa: achámos que o trabalho de descoberta e desenho cabia nas estimativas pequenas do início.

### O que nos comprometemos a melhorar no Sprint B

| Ação | Issue | Responsável | Feita? |
|---|---|---|---|
| Reestruturar o board: épicos com responsável e «Pronto quando», pontos só nas folhas, um responsável por issue e dependências como *Blocked by* | SB-06, #143 | Henrique Dias | Sim, a 1/12 |
| Escrever as regras novas na DoR, na DoD, na metodologia e no git-workflow | SB-07, #151 | Henrique Dias | Sim, a 2/12 |
| Cada história traz os seus testes, na DoD | SB-05, #141 | Leonardo Gomes | Sim, a 3/12 |
| Reestimar o Sprint B com a equipa | [01-reestimativa-do-sprint.md](../sprint-b/01-reestimativa-do-sprint.md) | Henrique Dias | Sim, a 1/12 |
| O Scrum Master revê o board à segunda e à quinta | [Metodologia](methodology.md#eventos) | Leonardo Gomes | Sim, desde 1/12, mas sem registo no Project. Daí a ação SC-05 (#279) |

## Sprint B (2026-11-02 a 2026-12-06)

Registo da SB-04 (#142). As respostas às perguntas vêm da conversa da equipa no Discord; os números, do GitHub a 2026-12-13 (PRs com merge na `main`, sem os do Dependabot).

### Factos

| | Sprint B |
|---|---|
| Entregas | 140 dos 150 pontos planeados em Done (93%), mais 7 antecipados do Sprint C: velocidade de 147 ([Resultado do Sprint B](../sprint-a/09-product-backlog.md#resultado-do-sprint-b)) |
| PRs com merge | 78, todos entre 1/12 e 6/12, 31 deles no último dia |
| Commits na `main` | 228 dos 231 na última semana (30/11 a 6/12) |
| Revisão dos PRs | 75 dos 78 PRs aprovados por outro membro, 32 deles sem comentário na aprovação |
| Bugs depois de dado como feito | 3, encontrados ao testar a `main`, com issues abertas a 5/12 (#226, #234, #236), e corrigidos no sprint |
| Board | Um só *status update* no Project, a 1/12 |

### Verificação das ações do Sprint A

As cinco ações foram feitas (tabela do Sprint A, acima). A revisão do board à segunda e à quinta aconteceu, mas sem registo no Project, e por isso passa a ter um *status update* semanal (SC-05).

### O que correu bem

- **A jornada principal funciona de ponta a ponta em produção,** com o modo sem IA.
- **As estimativas aproximaram-se da realidade:** 140 de 150 pontos, contra 40 estimados e cerca de 92 reais no Sprint A.
- **Cada história trouxe os seus testes,** desde a regra nova da DoD (2/12), e o deploy contínuo tem rollback ([ADR-008](../adr/ADR-008-deployment-e-ci-cd.md)).

### Que problemas tivemos

| Problema | Evidência | O que se inspeciona | Causa |
|---|---|---|---|
| O trabalho voltou a entrar todo no fim | 78 PRs entre 1/12 e 6/12; 228 dos 231 commits na última semana | Processos | O Sprint B coincidiu com entregas e avaliações de outras unidades curriculares. Sem metas intermédias no projeto, essas entregas passaram à frente e o trabalho acumulou na última semana. O balcão (F3), que depende das outras fatias, agravou o efeito |
| Aprovações que não dizem o que foi verificado | 32 dos 75 PRs aprovados sem comentário (no Sprint A, 16 de 26) | Interações | Com os PRs todos na mesma semana, a revisão ficou apressada |
| As issues não explicavam o que havia a desenvolver | Na apresentação do Sprint B, o professor criticou os critérios de aceitação e a Definition of Ready: outro developer, ao pegar numa issue, não percebia o objetivo nem o que tinha de desenvolver (a registar no FB-03, #152) | DoR | A DoR pede uma descrição clara e critérios verificáveis, mas não pede o contexto nem o âmbito. Uma issue podia cumprir todos os pontos e só ser clara para quem a escreveu |
| O board não mostrava o progresso durante o sprint | Um só *status update* no Project, a 1/12 | Ferramentas | Sem metas intermédias, não havia nada para reportar até ao fim |

Pressuposto que nos enganou: que cinco semanas chegavam para distribuir o trabalho sem datas internas.

### Definition of Ready e Definition of Done

**Definition of Ready:** as regras de 1/12 não chegaram, como mostrou a crítica do professor. O Lourenço propôs acrescentar à [DoR](definition-of-ready.md):

> Uma story tem contexto e âmbito: o que já existe, o que se desenvolve, o que fica de fora e o que é recusado.

A 2027-01-02, depois de nova crítica do professor às issues, a regra entrou na DoR e nos modelos de issue. O Henrique juntou que cada critério diga uma situação e um resultado que se possa testar, com os erros e as permissões. Entrou tarde: só serve para as issues que ainda não começaram.

As issues #34, #37, #58 e #59 já foram reescritas pelo Lourenço por causa desta crítica.

**Definition of Done:** sem alterações. Cada história trouxe os seus testes, e os 3 bugs foram apanhados ao testar a `main`, antes da review.

### O que nos comprometemos a melhorar no Sprint C

| Ação | Issue | Responsável | Feita? |
|---|---|---|---|
| Acrescentar à DoR o contexto e o âmbito, se a equipa concordar, e rever com essa regra as issues por começar | SB-04, #142 | Leonardo Gomes | A verificar na retrospetiva final (SC-01) |
| Integrar a meio do sprint: cada fatia com pelo menos um PR com merge na `main` até 2026-12-20 | SC-03, #277 | Leonardo Gomes | A verificar na retrospetiva final (SC-01) |
| Aprovar PRs dizendo o que foi verificado | SC-04, #278 | Leonardo Gomes | A verificar na retrospetiva final (SC-01) |
| *Status update* semanal no Project, com o estado de cada fatia | SC-05, #279 | Leonardo Gomes | A verificar na retrospetiva final (SC-01) |
