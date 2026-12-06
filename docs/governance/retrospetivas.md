# Retrospetivas

**Estado:** Em curso · **Responsável:** Leonardo Gomes (Scrum Master) · **Última revisão:** 2026-12-06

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
| O trabalho entrou todo no fim | Os 31 PRs entraram nos últimos 5 dias, 23 deles no último; 107 dos 109 commits são da última semana | Processos | Não. Os 71 PRs do Sprint B entraram todos a partir de 1/12, e 196 dos 199 commits são da última semana |
| O board registava o trabalho em vez de o planear | 75 das 87 issues foram criadas no mesmo dia (29/10), no fim do sprint (FB-02) | Ferramentas e processos | Em parte. Desde a reestruturação de 1/12 (SB-06, SB-07), o board acompanha o trabalho |
| Estimativas muito abaixo do trabalho | 40 pontos estimados e cerca de 92 na realidade. O EN-01 tinha 5 pontos, deu 13 e devia ter sido dividido | Processos | Sim. A equipa reestimou o Sprint B a 1/12, e fez 140 dos 150 pontos planeados |
| Aprovações que não dizem o que foi verificado | 16 dos 26 PRs aprovados não têm comentário na aprovação | Interações | Não. No Sprint B, 29 dos 68 PRs aprovados também não têm |
| A DoD não obrigava a escrever testes | «Os testes passam» não obrigava a escrevê-los | DoD | Sim. Desde 2/12, cada história traz os seus testes (SB-05, #141) |

Pressuposto a confirmar pela equipa: achámos que o trabalho de descoberta e desenho cabia nas estimativas pequenas do início.

### O que nos comprometemos a melhorar no Sprint B

| Ação | Issue | Responsável | Feita? |
|---|---|---|---|
| Reestruturar o board: épicos com responsável e «Pronto quando», pontos só nas folhas, um responsável por issue e dependências como *Blocked by* | SB-06, #143 | Henrique Dias | Sim, a 1/12 |
| Escrever as regras novas na DoR, na DoD, na metodologia e no git-workflow | SB-07, #151 | Henrique Dias | Sim, a 2/12 |
| Cada história traz os seus testes, na DoD | SB-05, #141 | Leonardo Gomes | Sim, a 3/12 |
| Reestimar o Sprint B com a equipa | [01-reestimativa-do-sprint.md](../sprint-b/01-reestimativa-do-sprint.md) | Henrique Dias | Sim, a 1/12 |
| O Scrum Master revê o board à segunda e à quinta | [Metodologia](methodology.md#eventos) | Leonardo Gomes | A verificar na retrospetiva do Sprint B |

## Sprint B (2026-11-02 a 2026-12-06)

Faz-se a 2026-12-06, logo a seguir à review (SB-04, #142). Começa por verificar as ações do Sprint A, acima.
