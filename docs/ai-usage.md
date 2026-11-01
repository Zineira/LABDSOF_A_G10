# Uso de IA

Registo do uso de IA no projeto. Uma linha por utilização; no fim de cada sprint, um resumo para a entrega "Use of AI" do Moodle.

## Sprint A

### Registo

| Data | Quem | Ferramenta | Pedido | Resultado | Revisão |
|---|---|---|---|---|---|
| 2026-10-25 | Leonardo Gomes | Claude | Criar a estrutura de pastas e ficheiros do repositório | README e pasta `docs/` com secções por preencher | Âmbito reduzido a estrutura vazia, sem decisões da equipa; commit feito manualmente |
| 2026-10-26 | Francisco Leal | Claude | Comparar a estrutura com os entregáveis do Sprint 1 no enunciado e acrescentar o que faltava | Ficheiros 11–13, pasta `diagrams/`, secções novas em 01, 02, 04, 05, 06, 09, `research/` e `adr/`, tudo por preencher | Âmbito limitado a estrutura vazia, sem conteúdo nem decisões da equipa |
| 2026-10-27 | Leonardo Gomes | Claude | Organizar a informação recolhida sobre alternativas e preencher as tabelas de `research/README.md` a partir dela | Tabelas de plano e de alternativas, lista de fontes, "Por investigar" e limitações em `research/README.md` | Pesquisa e recolha de fontes feitas pelo Leonardo, sem IA; a IA só organizou e redigiu o conteúdo fornecido |
| 2026-10-29 | Leonardo Gomes | Claude (skill deep-research) | Pesquisar para reforçar a análise de concorrência: verificar os concorrentes existentes, concorrentes europeus, outras instituições portuguesas e localizadores | Linhas corrigidas e novas na tabela de alternativas, fontes [17]–[38], oportunidade de diferenciação provisória, "Por investigar" e limitações em `research/README.md` | Esta ronda teve pesquisa feita pela IA. Só entraram dados lidos diretamente na fonte; os obtidos por resumos de pesquisa ficaram de fora. |
| 2026-10-30 | Leonardo Gomes | Claude | Passar as notas da chamada com o Bloco B para a análise, rever a oportunidade de diferenciação e reorganizar o documento para ser mais claro | `research/entrevista-c1-bloco-b.md`; `research/README.md` reescrito como resumo; tabela completa, fontes e notas de verificação movidas para `research/analise-concorrencia.md` | Chamada feita pelo Leonardo; a IA só organizou as notas e propôs a revisão. |
| 2026-10-28 | Henrique Dias | Claude | Propor épicos, histórias com critérios de aceitação, escala de estimativa, plano de release e divisão em fatias verticais a partir da abstração do produto e do enunciado (SA-13, docs 09 e 10) | Primeira versão de `09-product-backlog.md` e `10-next-sprint-scope.md` e criação das issues no Project | Prioridades, fatias e âmbito decididos pelo Henrique; somas de pontos verificadas por script; PR #5 revisto por outro membro |
| 2026-10-30 | Henrique Dias | Claude | Alinhar o backlog com a decisão do FB-01, a chamada C1 e a nova numeração das fontes (#83) | Histórias reescritas (assistente, aviso sem detalhes, confirmação no balcão), US-31 e US-32 novas, US-22 fora do âmbito, totais e âmbito do Sprint B revistos | Decisões de produto do Henrique, a partir do documento 12 e da visão; totais verificados por script |
| 2026-10-30 | Lourenço Mendes | Claude | Organizar a tabela de evidência do problema (SA-14, doc 01) a partir do que a equipa já tinha (pesquisa do SA-01 e dois relatos recolhidos pelo Lourenço) e identificar o que falta recolher | Tabela E1–E10 que separa evidência, relatos informais e suposições por validar (inquérito e portaria) | Fontes e relatos verificados pelo Lourenço; o que não tem fonte ficou marcado como suposição |
| 2026-10-30 | Henrique Dias | Claude | Redigir a avaliação de IA responsável (SA-11, doc 11) a partir do walking skeleton, do modelo de ameaças, do backlog e da research | Workflows, necessidade, riscos, dataset, casos AV-01 a AV-09, métricas, baseline, fallback e decisões em aberto em `11-responsible-ai.md` | Workflow e critérios de aceitação decididos pelo Henrique; os critérios ficam como proposta a rever com a primeira avaliação |
| 2026-10-30 | Lourenço Mendes | Claude | Redigir pressupostos, riscos e dependências (doc 06) e pesquisar preços para a estimativa de custos de operação (doc 07) do SA-09 | Primeira versão dos docs 06 e 07, com fontes datadas | Revisto pelo Lourenço; volumes de utilização marcados como [Hipótese] |
| 2026-10-29 | Francisco Leal | Claude | Auxiliar na sugestão de possíveis ataques e vulnerabilidades ao aplicar o STRIDE aos componentes e fluxos (SA-12, doc 12) | Sugestões de ameaças por categoria STRIDE, usadas como ponto de partida para o modelo de ameaças de `12-security-and-privacy.md` | A IA serviu só de auxílio |
| 2026-10-30 | Lourenço Mendes | Claude | Desenhar o inquérito aos estudantes (SA-02): perguntas, criação no Google Forms e documentação do desenho | Formulário publicado e `research/inquerito-estudantes.md` | Perguntas, títulos e público revistos e alterados pelo Lourenço antes de publicar |
| 2026-10-30 | Francisco Leal | Claude | Gerar ficheiros template, ficheiros base e a UI do walking skeleton (doc 13) | Ficheiros base em `code/` e UI da aplicação web | A IA serviu só de auxílio |
| 2026-11-01 | Lourenço Mendes | Claude | Analisar as respostas do inquérito (SA-02) e redigir resultados, decisões de produto e limitações | Secção Inquéritos, decisões e limitações em `research/README.md`; E9 no doc 01; A2–A4 no doc 06 | Revisto pelo Lourenço; números calculados a partir das respostas exportadas |
| 2026-11-01 | Henrique Dias | Claude | Rever os PRs do Sprint A contra o backlog e o FB-01, aplicar as reviews ao backlog e ao doc 11 e sincronizar as issues do Project (#83, #28) | Comentários nos PRs #93 a #97 e #103 a #105; validação da sugestão no Sprint B (US-14, #102); entrega sem aviso (US-24); local aproximado (US-30, #106); decisões em aberto e resultados do inquérito no doc 11 | Cada comentário foi lido e aprovado pelo Henrique antes de ser publicado; as aprovações dos PRs foram decisão dele; o board foi comparado com o backlog por script |

### Resumo para o Moodle

- **Agentes, skills e prompts:** <!-- A preencher no fim do sprint -->
- **Criação de conteúdo:** <!-- A preencher no fim do sprint -->
- **Revisão de conteúdo:** <!-- A preencher no fim do sprint -->
- **Como questionámos os resultados:** <!-- A preencher no fim do sprint -->