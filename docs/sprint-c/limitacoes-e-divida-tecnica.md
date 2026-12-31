# Limitações conhecidas e dívida técnica

**Estado:** Rascunho · **Responsável:** Nuno Oliveira (F2) · **Última revisão:** 2026-12-31

Este documento responde à EV-07 (#77). Diz o que o produto não faz e porquê, a dívida técnica que fica no código, o que não corre no ambiente de avaliação e as ameaças de segurança que ficam abertas. Foi escrito a partir da `main` de 2026-12-30 e dos PRs abertos a 2026-12-31. Os PRs que entrarem até ao fim do sprint (2027-01-03) podem fechar linhas destas tabelas, por isso o documento é revisto nesse dia.

## Limitações conhecidas

Uma limitação é algo que o produto não faz, por decisão ou por falta de tempo, e que quem o usa nota. A tabela seguinte diz, para cada uma, o impacto para quem usa e a alternativa que existe hoje.

| Limitação | Impacto para quem usa | Alternativa |
| --- | --- | --- |
| O login é simulado: não há SSO do ISEP ([ADR-007](../adr/ADR-007-autenticacao.md)) | Qualquer pessoa com acesso à página de login escolhe um utilizador de teste. Não serve para uso real | O código já usa um token com o papel, por isso o SSO só substitui o ecrã de login. No servidor da demo, uma credencial partilhada protege todas as páginas (#292) |
| O catálogo de espaços é um simulador ([ADR-006](../adr/ADR-006-integracao-externa.md)) | As salas podem não ser as reais do ISEP | O formulário aceita texto livre quando o catálogo falha ou não tem a sala |
| Os emails não chegam a caixas reais: fora de produção vão para o Mailpit (EN-15) | Na demo, o dono não recebe o email do aviso | O aviso aparece sempre na aplicação (US-18) |
| O modelo corre no processador, sem GPU ([ADR-001](../adr/ADR-001-modelo-de-linguagem-local.md)) | A primeira mensagem ao assistente pode demorar 30 s, e as seguintes 16 s, acima dos 5 s do NFR-04 (#223) | O formulário de perda não usa o modelo. Quando o modelo falha, o assistente passa às perguntas fixas |
| O assistente volta a perguntar o que a pessoa já disse quando passa às perguntas fixas (#223) | A conversa fica mais longa e pode parecer que o assistente não leu a mensagem | A pessoa confirma o resumo antes de gravar e pode corrigi-lo |
| O vigilante vê a pontuação da sugestão como uma percentagem, por exemplo «100%» (#224) | Uma sugestão pode parecer certa quando é só provável | O vigilante valida sempre a sugestão, e a posse confirma-se no balcão (regra 9) |
| O local onde o objeto foi encontrado é texto livre, sem o catálogo (#225) | Um local escrito de outra forma («sala 201» em vez de «B201») baixa a pontuação ou faz perder a sugestão | O vigilante procura no inventário por local e por data (US-26) |
| Quem perdeu nunca vê os objetos encontrados ([ADR-009](../adr/ADR-009-sem-catalogo-e-confirmacao-no-balcao.md)) | Não pode procurar sozinho; espera pelo aviso | É uma decisão de segurança (FB-01). A pessoa pode ir ao balcão sem aviso, e o vigilante procura com ela (US-20) |
| A IA só compara texto: não vê as fotos (US-08.2) | Um objeto mal descrito pelo vigilante pode não gerar sugestão | As fotos ajudam o vigilante a reconhecer o objeto no balcão |
| As fotos só aceitam JPEG e PNG | Uma foto em HEIC ou WebP é recusada, com uma mensagem a dizê-lo | No telemóvel, o campo abre a câmara, que normalmente grava em JPEG |
| A auditoria mostra as 200 linhas mais recentes que cumprem os filtros, sem páginas nem exportação (US-03) | Para ver mais linhas, o administrador tem de estreitar os filtros (datas, ação, objeto) | Os filtros cobrem as investigações previstas: um objeto, um vigilante ou um intervalo de datas |
| A auditoria não se pode apagar, nem no fim do prazo que o doc 12 prevê para ela (US-03) | Para quem usa, nada muda: as linhas só têm ids, sem dados pessoais. Mas ficam guardadas para sempre, contra o doc 12 | Uma função na base de dados que apague só as linhas mais antigas do que o prazo, chamada pela tarefa de retenção (US-25), com uma migração nova ([auditoria](auditoria-das-acoes-sensiveis.md#só-se-acrescentam-linhas)) |
| Ainda não é possível pedir mais detalhes ao dono (US-33, #100) | Se a descrição da perda não chegar, o vigilante tem de esperar que a pessoa venha ao balcão | O aviso diz à pessoa para trazer o código do caso, e as perguntas fazem-se no balcão |

## Dívida técnica

A dívida técnica é o que ficou mais simples do que devia no código, e que tem um custo se ficar assim. A tabela seguinte diz, para cada item, a causa, o risco, o esforço para o resolver e a issue onde se acompanha. O esforço é uma estimativa em pontos, a rever pela equipa, e «A criar» quer dizer que o item ainda não tem issue.

| Item | Causa | Risco | Esforço | Issue |
| --- | --- | --- | --- | --- |
| «Sair» não invalida o token na api, e a api arranca em produção com o `AUTH_SECRET` do `.env.example` | O login simulado guardou só um token assinado, sem lista de tokens revogados | Um token copiado serve até expirar (8 h). Com o segredo do exemplo, qualquer pessoa assina um token de vigilante | 3 pontos | #256 |
| A api liga-se à base de dados com o utilizador administrador do PostgreSQL | O mesmo utilizador corre as migrações e a aplicação ([ADR-004](../adr/ADR-004-base-de-dados.md)) | Um erro ou um ataque à api pode ler o schema do worker ou apagar tabelas | 2 pontos: um utilizador para migrar e outro para a aplicação, como o `matching_worker` (EN-14) | A criar |
| O contrato ainda marca como `planned` operações que já existem (`POST` e `GET /found-items`, `GET /drop-off-points`, `POST /auth/mock-login`, as notificações), e não tem `GET /found-items/{id}`, `GET /categories`, `GET /auth/me` nem as preferências de notificação | As fatias implementaram as rotas antes de atualizar o contrato (EN-07) | O teste de contrato não as verifica, por isso uma mudança na resposta pode partir a web sem o CI falhar | 2 pontos | A criar |
| O aviso de outra pessoa dá 403 em vez de 404 | O serviço das notificações não segue a regra das perdas | Revela que o aviso existe, embora os IDs sejam difíceis de adivinhar | 1 ponto | #257 (corrigido pelo #302, em review) |
| O modelo `FoundItemReport`, do walking skeleton, continua na base de dados | Fica até a US-09 passar a criar um objeto por confirmar | Duas formas de guardar um objeto encontrado; quem lê o esquema pode usar a errada | 2 pontos, com a US-09 | #39 |
| A web não tem testes unitários nem testes no browser | A DoD só pede testes à api e ao worker ([07-plano-de-testes.md](../sprint-b/07-plano-de-testes.md)) | Um erro numa página ou numa server action só se vê à mão | 5 pontos | #246, #251 |
| A cobertura de testes é medida no CI mas não bloqueia o merge | Ficou por decidir na retrospetiva (plano de testes, ponto em aberto 1) | A cobertura pode descer sem ninguém reparar | 1 ponto | A criar |
| Os alertas médios e baixos do Dependabot passam no CI | O CI só falha com vulnerabilidades altas ou críticas | Uma vulnerabilidade média fica sem prazo para ser corrigida | Contínuo: a regra está proposta no plano de testes (ponto em aberto 4) | A criar |

## O que não corre no ambiente de avaliação

O ambiente de avaliação é um computador com o Docker Compose, sem os sistemas do ISEP. A tabela seguinte diz o que não corre aí, ou corre de outra forma, e porquê.

| O quê | Porquê | O que corre no lugar |
| --- | --- | --- |
| SSO do ISEP | Não há acesso ao sistema de autenticação do ISEP | Login simulado com quatro utilizadores de teste: dois membros, um vigilante e um administrador ([ADR-007](../adr/ADR-007-autenticacao.md)) |
| Catálogo de espaços do ISEP | Não há acesso à API real | O `spaces-sim`, com um ficheiro de salas ([ADR-006](../adr/ADR-006-integracao-externa.md)) |
| Envio de emails | Não há um fornecedor de email contratado | O Mailpit, que mostra os emails em `localhost:8025` |
| O modelo de linguagem, num computador com menos de 8 GB de memória ou sem rede no primeiro arranque | O `ollama-pull` descarrega o modelo (cerca de 2 GB), e o modelo precisa de memória livre | O modo degradado: perguntas fixas no assistente e correspondência só por regras ([13-app-sem-ia.md](../sprint-b/13-app-sem-ia.md)) |
| O servidor da demo, fora do horário em que está ligado | O servidor desliga-se à noite, e pede uma credencial partilhada (#292) | O Compose em local, com os mesmos containers |
| O dashboard de operação no servidor | O Grafana não fica exposto à internet (#293) | Abre-se em `localhost:3003` em local, ou por túnel SSH no servidor |

## Ameaças que ficam abertas

A revisão de segurança do Sprint C é a EV-05 (#75), que atualiza o [doc 12](../sprint-a/12-security-and-privacy.md). Esta secção lista as ameaças do doc 12 que, a 2026-12-31, ainda não têm a mitigação completa, e é revista quando a EV-05 estiver na `main`.

| Ameaça | O que falta | Onde se acompanha |
| --- | --- | --- |
| T-11: sessão roubada ou login simulado fora da demo | Invalidar o token ao sair e recusar um segredo fraco em produção | #256 |
| T-07: um membro acede a dados de outra pessoa | O aviso de outra pessoa ainda dá 403, o que revela que existe. O #302, em review, corrige-o | #257 |
| T-09: abuso interno por um vigilante | A auditoria regista quem viu o quê (US-03), mas ninguém é avisado: o administrador só descobre se consultar | Indicadores do serviço (US-27, #57) |
| T-10 e T-19: pedidos em massa e sondagem pelo assistente | Os limites por pessoa e por IP entraram com a US-23 (#298) | #53 |
| T-13: dados pessoais em backups | Os backups não são cifrados e ficam na mesma máquina ([12-backup-e-reposicao-da-bd.md](../sprint-b/12-backup-e-reposicao-da-bd.md)) | EV-05 (#75) |
