# Product backlog

**Estado:** Concluído · **Responsável:** Henrique Dias (Product Owner) · **Última revisão:** 2026-12-06

O backlog vivo está no GitHub Projects: [Backlog](https://github.com/users/Zineira/projects/3). Este documento resume os épicos, as histórias, a escala de estimativa e o plano de release. Cada história abaixo está escrita para poder ser copiada diretamente para uma issue.

## Abstração do produto

Resumo do modelo em que o backlog se baseia. O detalhe fica em [04-domain-model.md](04-domain-model.md) e [05-architecture-and-technology.md](05-architecture-and-technology.md).

**Atores**

| Ator | O que faz |
|---|---|
| Membro da comunidade (estudante, docente, funcionário) | Descreve ao assistente o que perdeu, recebe um aviso quando pode haver correspondência e levanta o objeto no balcão; pode também comunicar que encontrou algo. Nunca vê objetos encontrados |
| Vigilante da portaria | Quem guarda os objetos: o vigilante da empresa de segurança contratada pelo ISEP [1] ou o funcionário que os recebe noutro local, como o Bloco B [C1]. Regista os objetos, vê as correspondências sugeridas, confirma a posse no balcão e faz a entrega |
| Administrador | Gere utilizadores, papéis e parâmetros (prazos de retenção, categorias, locais de entrega) |
| Assistente (chatbot) | Conversa com o membro para recolher a descrição do que perdeu e cria o registo de perda. Não tem acesso ao inventário e nunca diz se há correspondência |
| Sistema de correspondência (IA + regras) | Sugere correspondências entre perdidos e encontrados ao vigilante; nunca decide sozinho |

**Conceitos e ciclo de vida**

| Conceito | Estados |
|---|---|
| Registo de perda | Aberto → Possível correspondência → Resolvido · Cancelado · Expirado |
| Objeto encontrado | Em custódia → Em confirmação → Entregue · Doado · Descartado |
| Sugestão de correspondência | Proposta → Confirmada no balcão · Rejeitada · Obsoleta (origem: IA ou regras) |
| Confirmação no balcão | Aprovada → Entregue · Rejeitada (com motivo) |

**Fluxo principal:** o membro descreve a perda ao assistente → o vigilante regista o objeto encontrado → a correspondência é sugerida de forma assíncrona e só o vigilante a vê → o vigilante valida a sugestão → o membro recebe um aviso sem detalhes do objeto para ir ao balcão → o vigilante confirma a posse com perguntas sobre os detalhes privados e a identidade → entrega no balcão.

**Princípios que vêm do enunciado e do feedback:**

- A IA sugere e as pessoas decidem: nenhuma entrega acontece sem a confirmação do vigilante no balcão.
- Se a IA falhar, o assistente passa a perguntas fixas e a correspondência passa a regras (fallback); as regras servem de baseline na avaliação.
- **FB-01 (bots e pedidos visíveis):** os membros nunca veem objetos encontrados, nem num catálogo, nem nas sugestões, nem nos avisos. O assistente não tem acesso ao inventário. A posse é confirmada presencialmente com os detalhes privados do objeto encontrado, que nunca são mostrados nem pedidos online; online só se pede ao dono a descrição do que perdeu. Detalhe em [12-security-and-privacy.md](12-security-and-privacy.md) e em [investor-feedback.md](../feedback/investor-feedback.md).

## Base em evidência

Ligação entre a [investigação](../research/README.md) e o backlog. `[n]` é a fonte n da [análise de concorrência](../research/analise-concorrencia.md#fontes) e C1 é a [chamada com o Bloco B](../research/entrevista-c1-bloco-b.md); o que ainda não foi verificado está marcado como hipótese.

| O que a investigação encontrou | Consequência no backlog |
|---|---|
| No ISEP os objetos são guardados sem registo, em vários locais (Blocos B e H), e a procura é só presencial [C1]; o contrato de segurança atribui à empresa contratada os perdidos e achados, com um vigilante 24 h na Portaria H [1] | Registo único dos objetos com o local onde estão (US-08, US-26) e informação sobre onde entregar (US-32). A adoção por quem recebe os objetos é o maior risco por validar |
| Metade de quem perdeu algo no ISEP não o recuperou (10 de 19), muitos só dão pela falta no dia seguinte ou mais tarde (10 de 19), e nenhum dos 13 que responderam voltou ao balcão mais de uma vez ([inquérito I1](../research/README.md#inquéritos), 41 respostas) | Registo de perda com hora e local aproximados, e aviso quando pode haver correspondência (EP-02, EP-05). A métrica principal é a taxa de recuperação |
| 41% de quem encontra um objeto publica-o em grupos em vez de o entregar (12 de 29, I1) | US-32 no MVP, com o link divulgado nos grupos onde já se publicam objetos |
| O Bloco B já confirma o dono com perguntas sobre o objeto [C1] | A confirmação de posse fica no balcão e o produto apoia essa prática em vez de a substituir (EP-06) |
| Há publicações e páginas falsas de "perdidos e achados" em redes sociais [2] | FB-01: os membros nunca veem objetos encontrados; não há catálogo, chat entre pessoas nem reclamação online (US-12, US-17, US-20, US-21) |
| O portal do MAI exige prova de propriedade [3][39] | Detalhes privados que só o vigilante vê e usa no balcão (US-08, US-21) |
| O Bloco B guarda até ao fim do semestre [C1]; a FCTUC define prazos e destino para os não reclamados [5]; o Cartão de Cidadão tem de ser encaminhado de imediato [53] | Prazos configuráveis e tarefa de retenção (US-25) |
| Registo com IA e matching já existem na Pixit, no NotLost e na FoundFastApp [17][25][44] | O matching não diferencia só por si. A diferenciação está na verificação no balcão, na adaptação ao ISEP e na decisão humana com fallback sem IA (EP-04, EP-06) |
| Nenhuma instituição portuguesa analisada tem declaração de perda nem notificações [5][30][31][32] | Reforça o registo de perda pelo assistente e o aviso por email (US-05, US-17); o inquérito confirmou o interesse: 83% dão importância 4 ou 5 ao aviso (I1) |

## Escala de estimativa

Estimamos em **story points** na escala de Fibonacci, por comparação com histórias de referência, e não em horas. No Project usamos apenas o campo **Estimate** com estes valores; o campo *Size* deixa de ser usado.

| Pontos | Significado | História de referência |
|---|---|---|
| 1 | Alteração trivial, sem incerteza | Mudar o texto de um estado no ecrã |
| 2 | Pequena, um só componente, caminho conhecido | US-07 Editar ou cancelar um registo de perda |
| 3 | Um ecrã ou endpoint com regras simples e testes | US-06 Acompanhar os meus registos |
| 5 | Atravessa frontend, backend e dados, ou tem alguma incerteza | US-05 Registar um objeto perdido |
| 8 | Vários componentes ou comunicação assíncrona, incerteza relevante | US-12 Sugerir correspondências |
| 13 | Demasiado grande ou incerta: **não entra em sprint**, tem de ser dividida | — |

Regras:

- Estima a equipa toda (planning poker); o PO explica, não estima.
- O que tem 13 ou mais volta a *Refinement* e é dividido em sub-issues.
- A velocidade do Sprint B foi medida: ver [Resultado do Sprint B](#resultado-do-sprint-b). O Sprint C planeia-se com esse número e não com a hipótese de 102 pontos.
- Os pontos de cada história neste documento são os do Sprint A. No início do Sprint B a equipa reestimou o sprint ([estimativas.md](../sprint-b/estimativas.md)); o valor em vigor é sempre o do campo **Estimate** no Project.

## Divisão por fatias verticais

Cada pessoa é dona de uma **fatia vertical**: uma parte da jornada feita de ponta a ponta, com interface, API, dados, eventos, testes e observabilidade. Ninguém fica à espera de outra camada para entregar, e cada história fica pronta por quem a começou. Os nomes ficam em [team.md](../governance/team.md).

| Fatia | Nome | O que inclui | Épicos | Sprint B | Sprint C |
|---|---|---|---|---|---|
| F1 | Perdas e acompanhamento | Registar a perda pelo assistente ou por formulário, acompanhar o registo, escolher o local no catálogo de espaços, participação, usabilidade e acessibilidade | EP-02, EP-09, EP-10 | US-05, US-06, US-30, US-31, EN-07, EN-09 · **20** | US-04, US-07, US-28, US-29, EV-03, EV-04 · **16** |
| F2 | Portaria e identidade | Login e papéis, registo de encontrados, onde entregar, inventário e indicadores da portaria, logs | EP-01, EP-03, EP-08 | US-01, US-02, US-08, US-26, US-32, EN-05, EV-10 · **22** | US-03, US-09, US-10, US-27, US-34, EN-10 · **18** |
| F3 | Confirmação e entrega | Confirmação de posse no balcão, entrega, retenção, proteção contra abuso (FB-01), deploy | EP-06, EP-07 | US-20, US-21, US-24, EN-03, EN-06 · **17** | US-23, US-25, EV-05 · **11** |
| F4 | Correspondência e IA | Extração, sugestões, regras como fallback e baseline, salvaguardas da IA, modo degradado | EP-04 | US-11, US-12, US-13, US-14, US-15, EN-08 · **25** | US-16, US-33, EV-02, EV-08 · **13** |
| F5 | Notificações e plataforma | Emails e notificações, broker de eventos, CI, backups, desempenho, dataset de avaliação | EP-05, EP-11 | US-17, EN-02, EN-04, EV-01 · **18** | US-18, US-19, EN-11, EV-06 · **10** |
| Todas | Entrega final | Limitações, roadmap, pitch e demonstração (o PO coordena) | EP-12 | — | EV-07, EV-09 · **5** |

O F4 tem mais pontos no Sprint B e menos no C, porque a IA é o maior risco e tem de chegar cedo. Se o Sprint B não couber, a US-11 (F4) sai primeiro.

Esta tabela é o plano do Sprint A. Na reestimativa de 2026-12-01 a EN-05, o EV-10 e a EN-08 passaram para o F3, para equilibrar as fatias ([team.md](../governance/team.md)).

**Regras para não criar dependências entre fatias**

1. **A base comum fica feita antes do Sprint B.** O walking skeleton (EN-01) deixa prontos a aplicação web, a API, a base de dados, o worker do assistente, o CI e os containers; cada fatia constrói em cima disso. O broker (EN-04) e o login simulado (US-01) não fazem parte do skeleton: entram na primeira semana do Sprint B e, até lá, as outras fatias usam eventos simulados e um utilizador de teste fixo.
2. **Primeiro os contratos, depois o código.** No 1.º dia do Sprint B, cada fatia publica a API que expõe (OpenAPI) e os eventos que produz: `LostItemReported` (F1), `FoundItemRegistered` (F2), `MatchSuggested` e `SuggestionValidated` (F4), `ClaimDecided` (F3). O `SuggestionValidated` é consumido pelo F5, que envia o aviso (US-17). Uma alteração a um contrato publicado obriga a avisar quem o consome.
3. **Ninguém espera pelo trabalho de outra fatia: usa dados de teste ou um stub.** O F4 testa com eventos falsos antes de o F1 e o F2 estarem prontos, o F3 parte de sugestões criadas por seed e o F5 consome um `SuggestionValidated` simulado.
4. **Cada fatia trata dos seus dados.** Só escreve nas suas tabelas; aos dados das outras acede por API ou por evento, nunca diretamente.
5. **O que é transversal tem um dono, mas segue regras comuns.** O F2 define o formato dos logs e do correlation ID, o F3 os health checks e o F5 o CI. Cada fatia aplica essas regras ao seu próprio código.

## Épicos

| ID | Épico | Descrição | Prioridade | Sprint | Fatia | Pontos |
|---|---|---|---|---|---|---|
| EP-00 | Descoberta e desenho | Entregáveis do Sprint A: research, visão, desenho técnico, ADRs e walking skeleton | Must | A | PO, F2 a F5 | 40 |
| EP-01 | Identidade e acessos | Autenticação simulada, papéis, auditoria e gestão dos próprios dados | Must | B, C | F2 | 12 |
| EP-02 | Registo de perdas | Quem perdeu descreve o objeto ao assistente (ou num formulário) e acompanha o caso | Must | B, C | F1 | 12 |
| EP-03 | Objetos encontrados e custódia | O vigilante (ou quem encontrou) regista o objeto e o local onde está guardado; quem encontra sabe onde o entregar | Must | B, C | F2 | 12 |
| EP-04 | Correspondência assistida por IA | Extração de atributos, sugestões com explicação, baseline por regras e salvaguardas | Must | B, C | F4 | 29 |
| EP-05 | Notificações | Avisar o dono de forma assíncrona, fiável e configurável | Must | B, C | F5 | 10 |
| EP-06 | Confirmação de posse no balcão | O vigilante confirma presencialmente que o objeto é de quem o pede, sem nada exposto online (FB-01) | Must | B, C | F3 | 9 |
| EP-07 | Entrega e retenção | Entregar no balcão, fechar os casos e aplicar prazos de retenção | Must | B, C | F3 | 8 |
| EP-08 | Gestão da portaria | Inventário e indicadores para a portaria | Must | B, C | F2 | 10 |
| EP-09 | Participação e reconhecimento | Mecanismo de participação construtiva (enunciado 5.5) | Must | C | F1 | 5 |
| EP-10 | Integração com o catálogo de espaços | Locais do campus a partir de um simulador do sistema de gestão de espaços | Must | B | F1 | 5 |
| EP-11 | Plataforma e operação | CI/CD, deploy em containers, eventos, observabilidade e modo degradado | Must | B, C | Todas (base: F5) | 33 |
| EP-12 | Avaliação e entrega final | Avaliação de IA, usabilidade, acessibilidade, segurança, desempenho e apresentação | Must | B, C | Todas | 30 |
| EP-13 | Integração entre fatias | Contratos, eventos, convenções da base de dados e seeds que ligam as fatias | Must | B, C | Todas | — |
| EP-14 | Observabilidade e resiliência | Logs, health checks, métricas, dashboard e demonstrações de falha | Must | B, C | F2, F3 | — |
| EP-15 | Qualidade e testes | Plano de testes, E2E e avaliações de usabilidade, acessibilidade, segurança e desempenho | Must | B, C | Todas | — |
| EP-16 | Entrega final | Limitações, arquitetura, roadmap, pitch, demonstração e contribuição individual | Must | C | Todas (PO coordena) | — |
| EP-17 | Stakeholders e feedback | Feedback dos docentes e dos balcões, decisão tomada e o que muda | Must | B, C | PO | — |
| EP-18 | Gestão do projeto | Objetivos, reviews, retrospetivas, uso de IA, avaliação de pares e o board | Must | A, B, C | Todas | — |

Os épicos EP-13 a EP-18 foram criados na reestruturação do board de 2026-12-01 (SB-06), depois da crítica da review do Sprint A às issues. Agrupam itens que já existiam (EN, EV) e as tarefas de cada sprint (SB, SC, FB); a coluna **Pontos** fica vazia porque os itens continuam contados nos épicos de origem.

## Histórias de utilizador e itens do backlog

Formato: **ID · título · pontos · prioridade · sprint · fatia**. As histórias (`story`) seguem "Como … quero … para …"; os itens técnicos (`task`) descrevem o resultado esperado.

### EP-00 Descoberta e desenho (Sprint A)

Itens `task`, um por entregável do Sprint A (ver [correspondência com o enunciado](../README.md)).

| ID | Item | Documento | Pontos | Responsável |
|---|---|---|---|---|
| SA-01 | Análise de mercado e concorrência (#4) | `research/` | 3 | Leonardo Gomes |
| SA-02 | Research com utilizadores: plano, entrevistas ou inquérito, resultados e limitações | `research/` | 5 | Lourenço Mendes |
| SA-03 | Visão do produto, MVP, métricas e mecanismo de participação | 01 | 2 | Leonardo Gomes |
| SA-04 | Personas | 02 | 1 | Leonardo Gomes |
| SA-05 | Jornada principal e secundárias | 03 | 2 | Leonardo Gomes |
| SA-06 | Modelo de domínio | 04 | 3 | Nuno |
| SA-07 | Arquitetura, API, workflow assíncrono, integração e deployment | 05 | 5 | Nuno |
| SA-08 | ADRs das decisões pendentes | `adr/` | 3 | Nuno |
| SA-09 | Pressupostos, riscos, dependências e custos de operação | 06, 07 | 2 | Lourenço Mendes |
| SA-10 | NFRs mensuráveis | 08 | 1 | Nuno |
| SA-11 | Avaliação de IA responsável | 11 | 2 | Henrique Dias |
| SA-12 | Segurança e privacidade, incluindo resposta ao FB-01 | 12 | 2 | Francisco Leal |
| SA-13 | Product backlog e âmbito do próximo sprint | 09, 10 | 2 | Henrique Dias |
| SA-14 | Problem and Opportunity Report, incluindo o mapa de stakeholders | 01 | 2 | Lourenço Mendes |
| EN-01 | Walking skeleton: web → API → base de dados, build automático, um teste e deploy em container | 13 | 5 | Francisco Leal |

### EP-01 Identidade e acessos

**US-01 · Entrar com conta do ISEP simulada · 3 · Must · B · F2**
Como membro da comunidade, quero entrar com a minha conta do ISEP para que os meus registos fiquem associados a mim.
- Existe um login simulado (permitido pelo enunciado) que identifica o utilizador e o papel: membro, vigilante ou administrador.
- Sem sessão válida, a API responde 401 e a aplicação redireciona para o login.
- A forma de trocar o mock por SSO real fica descrita no ADR de autenticação.

**US-02 · Permissões por papel · 3 · Must · B · F2**
Como vigilante, quero que só os vigilantes vejam os detalhes privados dos objetos para que ninguém os use para reclamar o que não é seu.
- As regras de acesso estão na API e não apenas na interface.
- Um membro não acede a detalhes privados nem a registos de outros membros (403).
- Testes de integração cobrem cada papel nos endpoints sensíveis.

**US-03 · Auditoria de ações sensíveis · 3 · Should · C · F2**
Como administrador, quero um registo de quem viu detalhes privados, confirmou ou rejeitou a posse ou entregou objetos para poder investigar abusos.
- Cada ação sensível grava quem, quando, o quê e o correlation ID.
- O registo não pode ser alterado pela aplicação e é consultável pelo administrador.

**US-04 · Ver e apagar os meus dados · 3 · Should · C · F1**
Como membro da comunidade, quero ver e apagar os meus dados para controlar o que o sistema guarda sobre mim.
- Consigo exportar e apagar os meus registos que não estejam em confirmação no balcão.
- Ao apagar, os dados pessoais são removidos ou anonimizados; os dados estatísticos mantêm-se.

**US-39 · O vigilante entra diretamente na portaria · — · Should · C · F2** ([#232](https://github.com/Zineira/LABDSOF_A_G10/issues/232))
Como vigilante, quero ir diretamente para o inventário ou para as sugestões quando entro, para não passar pela página de quem perdeu um objeto.
- Depois do login, o vigilante e o administrador vão para a portaria e o membro para a página inicial; o logótipo leva cada papel à sua página inicial.

### EP-02 Registo de perdas

**US-05 · Descrever ao assistente o que perdi · 5 · Must · B · F1**
Como estudante que perdeu um objeto, quero dizer numa conversa o que perdi, onde e quando, para que o sistema o procure por mim sem eu ter de preencher um formulário.
- O assistente pergunta só o que falta: o objeto, o local (catálogo de espaços, US-30), a hora ou intervalo e os detalhes que o descrevem; uma frase pode preencher vários campos.
- Os valores que o modelo extrai só são aceites se estiverem na mensagem da pessoa; antes de gravar, a pessoa vê e confirma o resumo do registo.
- O assistente não tem acesso ao inventário e nunca diz se há correspondência.
- Os detalhes que permitem reconhecer o objeto ficam como detalhes privados: servem para confirmar a posse no balcão, e a resposta nunca vai para o modelo (US-15). Não pede dados pessoais, e a página avisa para não escrever números de documentos, de cartões nem dados de saúde.
- A conversa não é guardada; fica só o registo de perda. Ao gravar é publicado o evento `LostItemReported`.
- Se o modelo estiver indisponível, o assistente continua com perguntas fixas e mostra que está sem IA.
- O local pode ser incerto ou ter várias hipóteses («não sei bem onde», «na biblioteca ou na B201»), e fica registado como aproximado.

**US-06 · Acompanhar os meus registos · 3 · Must · B · F1**
Como quem perdeu um objeto, quero ver o estado de cada registo para saber se há novidades sem ter de ir à portaria.
- Lista com o estado (Aberto, Possível correspondência, Resolvido, Cancelado, Expirado) e a data da última alteração.
- Em "Possível correspondência" mostra só que deve ir ao balcão, com o local e o horário, sem nenhum detalhe do objeto encontrado.
- Enquanto a correspondência está a correr, o ecrã mostra "a procurar correspondências" (consistência eventual).

**US-07 · Editar ou cancelar um registo de perda · 2 · Should · C · F1**
Como quem perdeu um objeto, quero corrigir ou cancelar o registo para não ser chamado ao balcão sem necessidade.
- Editar volta a correr a correspondência.
- Cancelar marca as sugestões pendentes como obsoletas.

**US-31 · Registar a perda por formulário · 2 · Must · B · F1**
Como quem perdeu um objeto e não quer ou não consegue usar o assistente, quero registar a perda num formulário para ter o mesmo resultado.
- Os mesmos campos e validações do registo pelo assistente, no cliente e na API, com mensagens acessíveis.
- É a alternativa indicada quando o assistente está em baixo.
- A hora e o local podem ser aproximados: aceita um intervalo («ontem à tarde») e um local incerto («não sei bem onde»).

**US-35 · Abrir um registo de perda a partir de «As minhas perdas» · — · Should · C · F1** ([#228](https://github.com/Zineira/LABDSOF_A_G10/issues/228))
Como quem perdeu um objeto, quero abrir cada registo da lista e registar outra perda a partir dela, para ver o que registei sem voltar ao início.
- Cada registo abre a sua página, sem o identificador interno; a lista tem um botão para registar outra perda.

**US-38 · Usar o site no telemóvel · — · Must · C · F1** ([#231](https://github.com/Zineira/LABDSOF_A_G10/issues/231))
Como membro da comunidade, quero registar e acompanhar uma perda no telemóvel, porque é onde estou quando dou pela falta do objeto.
- As páginas do membro funcionam a 375 px sem scroll horizontal, o cabeçalho cabe numa linha ou num menu e na página inicial vê-se logo que há assistente e formulário.
- O NFR-05 passa a incluir ecrãs a partir de 375 px, e a EV-03 testa pelo menos uma tarefa no telemóvel.

### EP-03 Objetos encontrados e custódia

**US-08 · Vigilante regista objeto entregue no balcão · 5 · Must · B · F2**
Como vigilante, quero registar um objeto entregue com fotos e detalhes para que possa ser devolvido ao dono.
- Campos: categoria, descrição, local e data em que foi encontrado, fotos e detalhes privados (marcas, conteúdo, número de série).
- Guarda o local de custódia (por exemplo, Bloco B ou Portaria H) e, se a pessoa quiser, quem entregou o objeto, para o agradecimento (US-28).
- É gerado um código de custódia para etiquetar o objeto.
- Ao gravar é publicado o evento `FoundItemRegistered`.

**US-09 · Comunicar que encontrei um objeto · 3 · Should · C · F2**
Como quem encontrou um objeto, quero comunicar onde o deixei para que o dono o consiga recuperar.
- O registo fica "por confirmar" até o vigilante receber o objeto no balcão.
- Só depois da confirmação entra na correspondência.

**US-10 · Atualizar a localização de custódia · 2 · Could · C · F2**
Como vigilante, quero mudar o local onde o objeto está guardado quando ele passa de um local para outro, para o encontrar rapidamente na entrega.

**US-32 · Saber onde entregar um objeto encontrado · 2 · Must · B · F2**
Como quem encontrou um objeto, quero saber onde e a que horas o posso entregar para não ter de andar à procura de quem o receba.
- Mostra os locais de entrega e os horários, configurados pelo administrador.
- Disponível sem login, porque não tem dados pessoais nem do inventário.

### EP-04 Correspondência assistida por IA

**US-11 · Extrair atributos estruturados da descrição · 5 · Should · ~~B~~ C · F4**
> Passa para o Sprint C (proposta do PO, 2026-12-04): é a única `Should` do Sprint B e o plano de release diz que sai primeiro. A correspondência funciona sem ela: as regras e o modelo comparam as descrições diretamente (US-12.2, US-13).

Como vigilante, quero que a descrição livre seja convertida em atributos (tipo, cor, marca, características) para comparar objetos com mais facilidade.
- Corre de forma assíncrona depois do registo.
- Os atributos aparecem como "sugerido pela IA" e podem ser corrigidos; a correção fica guardada.
- Se a IA falhar, o registo fica válido só com os dados introduzidos.

**US-12 · Sugerir correspondências com explicação · 8 · Must · B · F4**
> Dividida no Sprint B em US-12.1 Projeção e escolha de candidatos (5) e US-12.2 Pontuação, explicação e fila do vigilante (8). Feita.

Como vigilante, quero ver as possíveis correspondências de cada objeto e de cada registo de perda, com uma explicação, para preparar a confirmação no balcão.
- Para cada novo registo (perda ou encontrado), o worker calcula candidatos e grava sugestões com pontuação, explicação e origem (IA ou regras).
- O processamento é idempotente: o mesmo evento recebido duas vezes não cria sugestões duplicadas.
- A sugestão é apresentada como "possível correspondência", nunca como confirmação.
- Só o vigilante vê as sugestões. O dono recebe apenas o aviso para ir ao balcão (US-17), sem nenhum detalhe do objeto encontrado.
- Na triagem, o vigilante vê do registo de perda só a descrição, a categoria, o local e a data, sem o nome nem o email do dono; a identidade só aparece quando a pessoa vem ao balcão (US-20).
- No Sprint C, com a auditoria (US-03), cada consulta de um registo de perda pelo vigilante passa a ficar registada (T-09).

**US-13 · Correspondência por regras como baseline e fallback · 5 · Must · B · F4**
Como vigilante, quero que a correspondência continue quando a IA está indisponível para que o serviço não pare.
- Regras: mesma categoria, local próximo, janela temporal e palavras-chave em comum. Um local marcado como aproximado (US-30) conta menos.
- Se o fornecedor de IA falhar ou exceder o tempo limite, usa as regras e marca a origem.
- A interface indica "sugestões sem IA" enquanto o fallback está ativo.
- As mesmas regras servem de baseline na avaliação (EV-02).

**US-14 · Validar ou rejeitar uma sugestão · 2 · Must · B · F4**
Como vigilante, quero validar uma sugestão antes de o dono ser avisado, ou marcá-la como "não corresponde", para não o fazer vir ao balcão sem razão.
- Nenhuma sugestão gera um aviso automático, mesmo com pontuação alta: o aviso (US-17) só sai depois de o vigilante a validar.
- O registo de perda só passa a "Possível correspondência" quando a sugestão é validada; até lá o dono continua a ver "Aberto", para o estado não revelar que há algo parecido em custódia (FB-01, T-19).
- A triagem usa a mesma vista sem identidade do dono da US-12.
- A validação gera o código do caso e publica o evento `SuggestionValidated`.
- A rejeição é guardada e usada como dado de avaliação.

**US-15 · Proteger o prompt e os dados pessoais · 3 · Must · B · F4**
Como responsável pela privacidade, quero que só a informação necessária chegue ao modelo de linguagem, no assistente e na correspondência, para evitar fugas de dados e prompt injection.
- Os detalhes privados e os dados pessoais não são enviados ao LLM; a escolha entre modelo local e fornecedor externo fica num ADR.
- O texto do utilizador é tratado como dado e não como instrução; a resposta é validada contra um esquema.
- Existem casos adversos de prompt injection no dataset de avaliação.

**US-16 · Detetar registos duplicados · 3 · Could · C · F4**
Como vigilante, quero ser avisado quando o mesmo objeto foi registado duas vezes para não ter inventário duplicado.

**US-33 · Pedir mais detalhes ao dono · 3 · Should · C · F4**
Como vigilante, quando uma descrição é demasiado vaga para distinguir objetos parecidos, quero pedir mais detalhes a quem a registou para não o chamar ao balcão sem razão.
- O membro recebe um aviso genérico e completa a descrição com o assistente; no fim, a correspondência volta a correr.
- Pede-se mais descrição do que o dono perdeu (por exemplo, "a tua garrafa azul tem algum detalhe que a identifique?"), nunca se pergunta por detalhes do objeto encontrado ("tem um autocolante na tampa?"). Os detalhes privados do objeto encontrado continuam só no balcão.
- O pedido é sempre o mesmo texto genérico e nunca usa informação do objeto encontrado, para não revelar o inventário (FB-01, T-19).
- Risco que fica: quem recebe o pedido pode deduzir que há algo parecido em custódia (T-19). Para o pedido não ser um sinal fiável, o vigilante também o pode enviar para registos vagos sem nenhuma correspondência.
- Limite de pedidos por registo de perda; cada pedido fica registado na auditoria (US-03).

**US-40 · Saber que as sugestões ainda estão a ser calculadas · — · Should · C · F4** ([#227](https://github.com/Zineira/LABDSOF_A_G10/issues/227))
Como vigilante, quero saber que as sugestões de um objeto que acabei de registar ainda estão a ser calculadas, para não concluir que não há correspondência.
- A página do objeto diz que a correspondência está a correr; a fila atualiza-se ou tem um botão para atualizar, e diz quando foi atualizada.
- Sem worker, a página diz que as sugestões vão chegar mais tarde (modo degradado).

### EP-05 Notificações

**US-17 · Notificar por email uma possível correspondência · 5 · Must · B · F5**
Como quem perdeu um objeto, quero ser avisado por email quando houver uma possível correspondência para ir ao balcão o quanto antes.
- Disparado de forma assíncrona pelo evento `SuggestionValidated`, depois de o vigilante validar a sugestão (US-14), nunca diretamente pelo `MatchSuggested`.
- Retries com backoff; ao falhar sempre, a mensagem vai para uma dead-letter queue e fica visível nos logs.
- Não envia duas vezes a mesma notificação (idempotência).
- O email não contém detalhes do objeto encontrado: diz que pode haver correspondência para a perda que a pessoa registou (a descrição dela numa linha, US-36), onde e quando ir ao balcão, e tem um link para essa perda. Inclui o código do caso, que a pessoa mostra no balcão (US-20). Avisa que a plataforma nunca pede passwords nem pagamentos.

**US-18 · Centro de notificações na aplicação · 3 · Should · ~~C~~ B · F5**
> Antecipada: feita no Sprint B pelo F5, com a US-17.

Como membro, quero ver as notificações na aplicação para não depender do email.

**US-19 · Preferências de notificação · 2 · Could · ~~C~~ B · F5**
> Antecipada: feita no Sprint B pelo F5.

Como membro, quero escolher como e quando sou notificado para não receber mensagens a mais.

**US-36 · Saber a que perda se refere o aviso · — · Should · B · F5** ([#229](https://github.com/Zineira/LABDSOF_A_G10/issues/229))
Como quem perdeu mais do que um objeto, quero que o aviso diga a que perda se refere, para saber o que ir buscar ao balcão.
- O email e a notificação dizem a descrição da perda que a própria pessoa registou, numa linha até 80 caracteres, e nunca nada do objeto encontrado (NFR-02).
- O link do email abre o registo dessa perda.
> Feita no Sprint B (#233), depois do teste de integração de 2026-12-04.

### EP-06 Confirmação de posse no balcão

**US-20 · Abrir o caso no balcão · 3 · Must · B · F3**
Como vigilante, quando alguém vem ao balcão por causa de um aviso, quero encontrar o caso dessa pessoa para ter à frente o registo de perda e o objeto sugerido.
- Pesquisa pelo código do caso que vem no aviso (US-17) ou pelo utilizador autenticado.
- Sem aviso, o vigilante pode abrir o caso a partir de um objeto do inventário que a pessoa descreva (US-24).
- Mostra o registo de perda lado a lado com o objeto encontrado e os seus detalhes privados, só ao vigilante.
- Sugere perguntas a fazer a partir dos detalhes privados, que o vigilante faz oralmente; a pessoa nunca os vê.

**US-21 · Confirmar ou rejeitar a posse · 3 · Must · B · F3**
Como vigilante, quero registar se a pessoa respondeu bem às perguntas e se a identidade foi confirmada, para entregar o objeto à pessoa certa.
- Aprovar passa o objeto para a entrega (US-24); rejeitar exige um motivo e mantém o objeto em custódia.
- Regista que a identidade foi confirmada e como, sem copiar o número do documento.
- O resultado é publicado no evento `ClaimDecided`.

**US-22 · Catálogo de encontrados com informação reduzida · Won't**
Fora do âmbito por decisão do FB-01: um catálogo, mesmo com informação reduzida, deixaria bots e contas recolher o inventário para preparar reclamações falsas (T-02 em [12-security-and-privacy.md](12-security-and-privacy.md)).

**US-23 · Limitar abusos do assistente e das confirmações · 3 · Should · C · F3**
Como vigilante, quero que contas ou bots que criem registos em massa para sondar o inventário, ou que falhem confirmações repetidamente, sejam bloqueados, para proteger os objetos (FB-01).
- Limites por utilizador e por IP; limite de mensagens por conversa e de registos de perda abertos por utilizador.
- Bloqueio temporário depois de N confirmações rejeitadas no balcão.
- Os bloqueios ficam registados na auditoria (US-03).

### EP-07 Entrega e retenção

**US-24 · Registar a entrega no balcão · 3 · Must · B · F3**
Como vigilante, quero registar a entrega depois de confirmar a posse para fechar o caso.
- Regista que vigilante entregou, a quem, quando e com que código do caso; a entrega exige o código do caso e a identidade confirmada (US-21).
- A confirmação e a entrega acontecem na mesma ida ao balcão, por isso não há código de levantamento separado; o código do caso substitui-o como mitigação de T-01, T-08 e T-09.
- Se a pessoa vier ao balcão sem aviso, o vigilante abre o caso a partir do inventário (US-20). A entrega fica registada como "sem aviso", sem código do caso, e continua a exigir a confirmação de posse e a identidade confirmada.
- Fecha a sugestão (Confirmada), o objeto encontrado (Entregue) e o registo de perda (Resolvido).

**US-25 · Aplicar prazos de retenção · 5 · Should · C · F3**
Como administrador, quero que objetos não reclamados e dados antigos sejam tratados automaticamente para cumprir a política de retenção.
- Tarefa agendada assíncrona marca objetos para doação ou descarte depois do prazo configurado.
- Os dados pessoais de casos fechados são anonimizados depois do prazo definido em [12-security-and-privacy.md](12-security-and-privacy.md).

### EP-08 Gestão da portaria

**US-26 · Inventário da portaria · 3 · Must · B · F2**
Como vigilante, quero listar e filtrar os objetos em custódia para saber o que tenho, onde está e o que tem correspondência.
- Filtros por estado, categoria, local de custódia e data; pesquisa por código de custódia.

**US-27 · Indicadores do serviço · 5 · Should · C · F2**
Como responsável da segurança do ISEP, quero ver a taxa de devolução e o tempo até à devolução para saber se o serviço melhorou.
- Mostra as métricas de sucesso definidas em [01-product-vision.md](01-product-vision.md), incluindo a percentagem de sugestões aceites (IA vs regras).

**US-34 · Lembrete para completar o registo de um objeto · 2 · Could · C · F2**
Como vigilante, quero ser avisado dos objetos em custódia a que falta o local ou os detalhes privados, para que todos possam ser confirmados no balcão.
- Lista no inventário (US-26) os registos incompletos, com o que falta em cada um.

**US-37 · Ver no inventário que o dono já foi avisado · — · Should · C · F2** ([#230](https://github.com/Zineira/LABDSOF_A_G10/issues/230))
Como vigilante, quero ver no inventário que um objeto já tem uma sugestão validada e um dono avisado, para saber o que dizer se alguém vier perguntar por ele.
- O inventário e a página do objeto mostram o dono avisado e o código do caso, com filtro; os dados vêm da F4 por API ou evento (regra 4 das fatias).

### EP-09 Participação e reconhecimento

**US-28 · Agradecer a quem encontrou · 2 · Must · C · F1**
Como quem recuperou um objeto, quero enviar um agradecimento a quem o encontrou para reconhecer o gesto.
- Opcional e anónimo nos dois sentidos; não revela identidades.
- Só é possível depois de uma entrega registada (US-24) em que quem encontrou ficou identificado (US-08), e uma vez por entrega.

**US-29 · Histórico das minhas contribuições · 3 · Could · C · F1**
Como quem entrega objetos encontrados, quero ver quantos objetos ajudei a devolver para me sentir motivado a continuar.
- Opt-in, visível só para o próprio, sem pontos, prémios nem rankings públicos.
- Conta só entregas confirmadas no balcão.

### EP-10 Integração com o catálogo de espaços

**US-30 · Escolher o local a partir do catálogo de espaços · 5 · Must · B · F1**
Como membro, quero escolher o edifício e a sala de uma lista para que a correspondência por local seja fiável.
- Os espaços vêm de um simulador do sistema de gestão de espaços do ISEP (integração externa).
- Os dados são guardados em cache; se o sistema estiver indisponível ou devolver dados inválidos, usa a cache ou aceita texto livre e assinala-o.
- Quem não sabe ao certo onde perdeu pode escolher só o edifício ou vários espaços; o local fica marcado como aproximado e a correspondência dá-lhe menos peso (US-05, US-13, US-15).

### EP-11 Plataforma e operação

| ID | Item | Resultado esperado | Pontos | Prioridade | Sprint | Fatia |
|---|---|---|---|---|---|---|
| EN-01 | Walking skeleton | Ver EP-00 | 5 | Must | A | F5 |
| EN-02 | Pipeline de CI | Build, testes, análise estática e imagem de container em cada PR. Verificação de dependências (enunciado 8.5, T-17): `pnpm audit` que falha o build com vulnerabilidades altas ou críticas, `.github/dependabot.yml` com atualizações semanais agrupadas (npm em `code/`, GitHub Actions e Docker) e Dependabot security updates ligados | 5 | Must | B | F5 |
| EN-03 | Deploy contínuo | Deploy automático da `main` num ambiente acessível, com configuração por ambiente, segredos fora do repositório e rollback documentado | 5 | Must | B | F3 |
| EN-04 | Infraestrutura de eventos | Broker com retries, dead-letter queue e consumidores idempotentes | 5 | Must | B | F5 |
| EN-05 | Logs estruturados e correlation ID | Logs JSON com o mesmo correlation ID entre API, broker e worker | 3 | Must | B | F2 |
| EN-06 | Health checks e métricas | Endpoints de health por serviço e métricas iniciais (pedidos, erros, latência, fila, chamadas à IA) | 3 | Must | B | F3 |
| EN-07 | Contratos de API | OpenAPI de cada serviço, publicado e validado no CI | 2 | Must | B | F1 |
| EN-08 | Demonstração de modo degradado | Guião reproduzível: IA desligada → fallback por regras; email em baixo → notificações em fila | 2 | Must | B | F4 |
| EN-09 | Testes E2E da jornada principal | Da perda à entrega, a correr no CI | 3 | Must | B | F1 |
| EN-10 | Dashboard operacional | SLIs do produto (taxa de erro, latência, tamanho da fila, disponibilidade da IA) | 3 | Must | C | F2 |
| EN-11 | Backup e recuperação | Backup da base de dados e procedimento de reposição testado ([backup.md](../sprint-b/backup.md)) | 2 | Should | ~~C~~ B (antecipada) | F5 |
| EN-12 | Seed dos locais de entrega e das categorias | Bloco B e Portaria H, com horários, e as categorias, na base de dados | 1 | Must | B | F2 |
| EN-13 | Modelo de dados do Sprint B | Convenções para cada fatia criar as suas tabelas sem esperar pelas outras ([base-de-dados.md](../sprint-b/base-de-dados.md)) | 3 | Must | B | F2 |
| EN-14 | Base de dados do worker | Projeção e candidatos no schema `matching`, com utilizador próprio que não acede a `cases` | 3 | Must | B | F4 |
| EN-15 | Simulador de email | Mailpit no Compose, para ver os avisos sem emails reais e desligá-lo na demo de falha | 2 | Must | B | F5 |
| EN-16 | Seed da jornada | Pôr a jornada em qualquer ponto, para desenvolvimento e para a demo | 3 | Must | B | F5 |
| EN-17 | Release final versionada | Versão final publicada (enunciado 12.2) | 2 | Must | C | F5 |
| EN-18 | Guia de deployment e operação | Pôr o produto em produção e operá-lo (enunciado 9 e 12.3) | 3 | Must | C | F3 |
| EN-19 | Demonstração de resiliência e modo degradado | Mais falhas do que a demo do Sprint B (EN-08) | 3 | Must | C | F5 |
| EN-20 | Avisar o dono real da perda | O aviso da US-17 vai para quem registou a perda e não para o membro de teste | — | Must | B | F1 |
| EN-21 | Ligar o balcão ao dono e ao estado da perda | O vigilante vê o nome do dono (US-20) e a entrega passa a perda a «Resolvida» (US-24) | — | Must | B | F1 |

A EN-12 a EN-16 nasceram no planning do Sprint B, a EN-17 a EN-19 na reestruturação de 2026-12-01 e a EN-20 e a EN-21 durante o sprint, quando a integração entre fatias mostrou o que faltava (por isso não têm estimativa).

### EP-12 Avaliação e entrega final

| ID | Item | Pontos | Prioridade | Sprint | Fatia |
|---|---|---|---|---|---|
| EV-01 | Dataset de avaliação de IA (sintético e documentado, com casos representativos e adversos) | 3 | Must | B | F5 |
| EV-02 | Relatório de avaliação: IA vs baseline por regras (qualidade, latência, custo) | 5 | Must | C | F4 |
| EV-03 | Testes de usabilidade com utilizadores e plano de melhorias | 3 | Must | C | F1 |
| EV-04 | Revisão de acessibilidade (WCAG 2.1 AA) e correções | 3 | Must | C | F1 |
| EV-05 | Revisão de segurança e threat model atualizado | 3 | Must | C | F3 |
| EV-06 | Evidência de desempenho e escalabilidade | 3 | Must | C | F5 |
| EV-07 | Limitações conhecidas, registo de dívida técnica e roadmap | 2 | Must | C | Todas (PO coordena) |
| EV-08 | Narrativa da evolução da arquitetura e ADRs atualizados | 2 | Must | C | F4 |
| EV-09 | Pitch final, demonstração técnica e evidência de contribuição individual | 3 | Must | C | Todas (PO coordena) |
| EV-10 | Plano de testes justificado (tipos escolhidos e o que fica por testar) | 3 | Must | B | F3 |
| EV-11 | Avaliação da IA no CI, para ver logo quando uma alteração a piora | 3 | Should | C | F4 |
| EV-12 | Evidência de testes: resultados e cobertura ao lado do plano | 2 | Must | C | F3 |
| EV-13 | Roadmap do produto depois do MVP | 2 | Must | C | PO |
| EV-14 | Declarações de contribuição individual (o Scrum Master coordena) | — | Must | C | Todas |

## Plano de release inicial

| Sprint | Entrega | Objetivo do sprint | Épicos | Pontos planeados |
|---|---|---|---|---|
| A | 2026-11-01 | Mostrar que o problema é real e que o MVP proposto é a mais pequena experiência credível, com um walking skeleton a correr | EP-00 | 40 |
| B | 2026-12-06 | Pôr a jornada principal a funcionar de ponta a ponta e em produção: perda pelo assistente → encontrado → sugestão ao vigilante → aviso → confirmação no balcão → entrega, com fallback sem IA | EP-01 a EP-08, EP-10, EP-11, EP-12 (EV-01, EV-10) | 102 |
| C | 2027-01-03 | Avaliar, reforçar e apresentar: avaliação de IA, segurança contra abuso (FB-01), retenção, participação e operação | EP-01 a EP-09, EP-11 a EP-18 | 73 (no Project: 88) |

**Capacidade (hipótese):** o Sprint B tem 102 pontos planeados (97 `Must` e 5 `Should`). Se a velocidade medida a meio do sprint mostrar que não cabe, sai primeiro a única `Should` do Sprint B (US-11, 5 pts) e depois simplificam-se as `Must` sem as remover (por exemplo, US-26 sem filtros). O total do Sprint C é revisto com a velocidade real do Sprint B.

Os números reais estão na secção seguinte. Depois da reestimativa, o Sprint B ficou com 145 pontos no Project e não com 102.

## Resultado do Sprint B

Estado no board a **2026-12-06**, dia da review. A tabela fica fechada na review (SB-01).

| | Pontos | % dos 150 |
|---|---|---|
| Feito (Done) | 134 | 89% |
| Por fazer (US-02, EN-12) | 6 | 4% |
| Passou para o Sprint C (US-11, US-08.2, RS-01) | 10 | 7% |
| **Planeado** | **150** | |
| Antecipado do Sprint C e feito (US-18, US-19, EN-11) | 7 | |

O plano reestimado tinha 145 pontos. Os 5 a mais são os bugs encontrados ao testar a `main` a 2026-12-04 e corrigidos no sprint (#226 no #238, #234 no #235, #236 no #237) e a #247 (1 ponto), aberta a 2026-12-06 porque o `deploy.md` não dizia que o servidor precisava do `MATCHING_DB_PASSWORD`. A EN-21 e a US-36 também foram feitas no sprint, mas não têm estimativa e não contam nos pontos. A EN-09 (testes E2E da jornada, 5 pontos) chegou a passar para o Sprint C, mas o teste da jornada completa entrou na `main` no dia da review (#241) e conta como feita no Sprint B.

**Velocidade:** 141 pontos feitos (134 do plano e 7 antecipados). É mais do que a hipótese de 102 do Sprint A, mas o plano reestimado não coube. Quase tudo entrou na `main` entre 1 e 6 de dezembro: o balcão (F3) dependia do trabalho das outras fatias e só pôde integrar no fim, e as outras fatias também abriram os PRs tarde. Por isso a velocidade é um teto e não um ritmo: o Sprint C planeia-se abaixo dela e com integração a meio do sprint.

**O que não fica feito no Sprint B.** Os itens marcados «Sprint C (passou)» já estão na iteração do Sprint C no board; os outros decidem-se na review:

| Item | Pontos | Fatia | Proposta | Motivo |
|---|---|---|---|---|
| US-11 Extrair atributos | 5 | F4 | Sprint C (passou) | `Should`; o plano de release diz que sai primeiro. A correspondência não precisa dela |
| US-08.2 Fotos do objeto | 3 | F2 | Sprint C (passou) | O inventário e o balcão funcionam sem fotos; o vigilante identifica o objeto pelo código de custódia |
| US-02 Permissões por papel | 5 | F2 | Sprint C | O guard e o `@Roles` já existem e protegem os endpoints do vigilante; falta rever os endpoints sensíveis um a um e os testes por papel que a issue pede |
| EN-12 Seed dos locais e categorias | 1 | F2 | Fechar na review | Os locais e as categorias já entram por uma migração da api, que corre ao arrancar; falta fechar a issue |
| RS-01 2.ª chamada aos balcões | 2 | F1 | Sprint C (passou) | Depende da disponibilidade dos balcões; o resultado entra no FB-03 |

Os itens sem pontos (SB-01 a SB-04) são as tarefas de fecho do sprint e fecham na review e na retrospetiva.

**Impacto no Sprint C.** O Sprint C tem 98 pontos no Project (2026-12-06), dos quais 7 já estão feitos e 10 vieram do Sprint B. Com o que ainda pode passar (US-02: 5 pontos), os bugs por estimar (#223 a #225) e as histórias novas US-35, US-37 a US-40 (#227, #228, #230 a #232), fica acima do que a equipa entregou no Sprint B com integração a tempo. Se não couber, saem primeiro as `Could` (US-10, US-16, US-29, US-34: 10 pontos) e depois as `Should` sem ligação à avaliação final (US-09, US-04).

## Critério de priorização

A prioridade MoSCoW foi decidida pelo Product Owner com esta ordem:

1. **Jornada principal:** o que é preciso para devolver um objeto ao dono de ponta a ponta.
2. **Requisitos obrigatórios do enunciado** para o sprint em causa (secções 6 e 7).
3. **Feedback do investidor (FB-01):** as medidas contra reclamações falsas e bots.
4. **Redução de risco:** o que valida os pressupostos mais arriscados (IA útil, adoção pelos vigilantes da empresa de segurança contratada) entra mais cedo.
5. **Valor para a comunidade face ao esforço**, para tudo o resto.

## Fora do âmbito (por agora)

| Fora do âmbito | Porquê |
|---|---|
| Aplicação móvel nativa | Uma aplicação web responsiva cobre as jornadas com menos esforço |
| SSO real do ISEP | O enunciado aceita autenticação simulada no MVP; fica preparado no ADR |
| Integração real com sistemas do ISEP | Usamos um simulador realista; não temos acesso aos sistemas reais |
| Mais do que um campus | O MVP valida o problema num só campus |
| Catálogo de objetos encontrados e reclamação online | FB-01: deixariam bots e contas recolher o inventário e preparar reclamações falsas; a posse é confirmada no balcão |
| Chat entre dono e quem encontrou | Expõe identidades e abre espaço a abuso; o vigilante faz a mediação |
| Pesquisa por semelhança de imagem | Custo e incerteza altos para o MVP; reavaliar depois da avaliação de IA |
| Recompensas monetárias e rankings públicos | Sem ligação clara aos resultados e com risco de manipulação (enunciado 5.5) |
