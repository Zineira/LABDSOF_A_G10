# Reestimativa do Sprint B

**Estado:** Aceite · **Responsável:** Henrique Dias (Product Owner) · **Última revisão:** 2026-12-01

Na review do Sprint A vimos que várias issues tinham muito menos pontos do que o trabalho que deram. Este documento propõe novos valores para o Sprint B, para cada um rever a sua fatia antes do planning.

**Decisão (2026-12-01):** a equipa aceitou a coluna **Proposta**, que passou para o campo **Estimate** do Project, por isso a coluna **Dono** ficou por preencher. Os itens que não estavam nestas tabelas ficaram com RS-01 2, EN-12 1, EN-13 3, EN-14 3, EN-15 2 e EN-16 3, e o Sprint B soma 145 pontos. Depois disto, a EN-05, o EV-10 e a EN-08 passaram para o F3, para equilibrar as fatias ([team.md](../governance/team.md)): cada pessoa fica entre 27 e 32 pontos.

## Como fazer

1. Cada um revê os itens da sua fatia (já estão atribuídos no board) e escreve a sua estimativa na coluna **Dono**, usando a [escala do backlog](../sprint-a/09-product-backlog.md#escala-de-estimativa).
2. Um item com 13 ou mais pontos não entra no sprint: divide-se em sub-issues.
3. No planning, a equipa compara as estimativas, fecha o valor e atualiza o campo **Estimate** no Project.

A coluna **Proposta** é só um ponto de partida, escrito pelo Product Owner. Pelas nossas regras, quem estima é a equipa.

## Sprint B

As três issues maiores já foram divididas em sub-issues. Nas sub-issues, a estimativa conta no lugar da issue-mãe.

### F1 Perdas e acompanhamento · Lourenço

| Item | Atual | Proposta | Porquê | Dono |
|---|---|---|---|---|
| US-05 Descrever ao assistente o que perdi | 5 | 8 | O chat já existe, mas falta o resumo para confirmar, o catálogo de espaços, o local aproximado e as perguntas fixas sem IA; passa pela web, pela api, pelo worker e pelo modelo | |
| US-06 Acompanhar os meus registos | 3 | 3 | Um ecrã com regras simples | |
| US-30 Escolher o local do catálogo de espaços | 5 | 5 | Simulador, cache e alternativa em texto livre | |
| US-31 Registar a perda por formulário | 2 | 2 | O formulário já existe no walking skeleton | |
| EN-07 Contratos de API | 2 | 3 | OpenAPI da api e do worker e os eventos, validados no CI | |
| EN-09 Testes E2E da jornada principal | 3 | 5 | Atravessa todas as fatias e depende do trabalho dos outros | |
| **Total** | **20** | **26** | | |

### F2 Portaria e identidade · Nuno

| Item | Atual | Proposta | Porquê | Dono |
|---|---|---|---|---|
| US-01 Entrar com conta do ISEP simulada | 3 | 5 | Login, sessão e papéis, na web e na api, preparado para o SSO (ADR-007) | |
| US-02 Permissões por papel | 3 | 5 | Toca em todos os endpoints, com testes por papel (NFR-01) | |
| US-08 Vigilante regista objeto entregue no balcão | 5 | 8: dividida | Dividida em sub-issues (#125 e #126) | |
| ↳ US-08.1 Registar o objeto e o código de custódia | — | 5 | Campos, detalhes privados, local de custódia, código e evento | |
| ↳ US-08.2 Fotos do objeto | — | 3 | Upload e acesso só do vigilante | |
| US-26 Inventário da portaria | 3 | 3 | Pesquisa com filtros | |
| US-32 Saber onde entregar um objeto encontrado | 2 | 2 | Página pública com os pontos de entrega | |
| EN-05 Logs estruturados e correlation ID | 3 | 3 | | |
| EV-10 Plano de testes justificado | 3 | 3 | | |
| **Total** | **22** | **29** | | |

### F3 Confirmação e entrega · Leonardo

| Item | Atual | Proposta | Porquê | Dono |
|---|---|---|---|---|
| US-20 Abrir o caso no balcão | 3 | 3 | | |
| US-21 Confirmar ou rejeitar a posse | 3 | 3 | | |
| US-24 Registar a entrega no balcão | 3 | 5 | Muda o estado de três agregados numa transação, com controlo de concorrência, e tem o caso "sem aviso" | |
| EN-03 Deploy contínuo | 5 | 8: dividida | Dividida em sub-issues (#127 e #128) | |
| ↳ EN-03.1 Deploy automático da main | — | 5 | Deploy em cada merge, configuração por ambiente e rollback | |
| ↳ EN-03.2 Proxy com TLS e segredos | — | 3 | HTTPS, cookies `Secure` e segredos fora do repositório | |
| EN-06 Health checks e métricas | 3 | 3 | | |
| **Total** | **17** | **22** | | |

### F4 Correspondência e IA · Henrique

| Item | Atual | Proposta | Porquê | Dono |
|---|---|---|---|---|
| US-11 Extrair atributos (Should) | 5 | 5 | | |
| US-12 Sugerir correspondências com explicação | 8 | 13: dividida | Dividida em sub-issues (#123 e #124) | |
| ↳ US-12.1 Projeção e escolha de candidatos | — | 5 | Consumir os eventos, projeção só com campos públicos e idempotência | |
| ↳ US-12.2 Pontuação, explicação e fila do vigilante | — | 8 | Pontuação com o modelo, explicação, evento e vista sem identidade | |
| US-13 Correspondência por regras | 5 | 5 | | |
| US-14 Validar ou rejeitar uma sugestão | 2 | 3 | Além do estado, gera o código do caso e publica um evento | |
| US-15 Proteger o prompt e os dados pessoais | 3 | 3 | | |
| EN-08 Demonstração de modo degradado | 2 | 2 | | |
| **Total** | **25** | **31** | | |

### F5 Notificações e plataforma · Francisco

| Item | Atual | Proposta | Porquê | Dono |
|---|---|---|---|---|
| US-17 Notificar por email | 5 | 8 | Consumidor assíncrono, retries, dead-letter queue e sem duplicados | |
| EN-02 Pipeline de CI | 5 | 2 | O CI já existe no walking skeleton; falta acrescentar o que o Sprint B precisa | |
| EN-04 Infraestrutura de eventos | 5 | 8 | RabbitMQ, outbox, consumidores idempotentes e dead-letter queue | |
| EV-01 Dataset de avaliação de IA | 3 | 5 | 150 perdas, 150 objetos, 40 conversas e 20 casos adversos | |
| **Total** | **18** | **23** | | |

### Total

| | Atual | Proposta |
|---|---|---|
| Sprint B | 102 | 131 |

Se a equipa confirmar valores perto destes, o Sprint B não cabe como está. Pela regra do backlog, sai primeiro a US-11 e depois simplificam-se Musts, sem as remover.

## O que o Sprint A nos ensinou

Mesma escala, aplicada ao que o Sprint A deu na realidade. Serve para calibrar a velocidade, não para mudar o que já está fechado.

| Item | Estimado | Na realidade |
|---|---|---|
| SA-01 Análise de mercado e concorrência | 3 | 8 |
| SA-02 Research com utilizadores | 5 | 8 |
| SA-03 Visão do produto | 2 | 5 |
| SA-04 Personas | 1 | 3 |
| SA-05 Jornadas | 2 | 5 |
| SA-06 Modelo de domínio | 3 | 5 |
| SA-07 Arquitetura | 5 | 8 |
| SA-08 ADRs | 3 | 5 |
| SA-09 Pressupostos, riscos e custos | 2 | 5 |
| SA-10 NFRs | 1 | 3 |
| SA-11 IA responsável | 2 | 5 |
| SA-12 Segurança e privacidade | 2 | 8 |
| SA-13 Backlog e âmbito do sprint | 2 | 8 |
| SA-14 Problem and Opportunity Report | 2 | 3 |
| EN-01 Walking skeleton | 5 | 13: devia ter sido dividido |
| **Total** | **40** | **92** |

O Sprint A durou cerca de 7 semanas e deu perto de 90 pontos nesta escala. O Sprint B tem 5 semanas, por isso 131 pontos é bastante mais do que o ritmo do Sprint A.
