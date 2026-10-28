# Product backlog

**Estado:** Rascunho · **Responsável:** Henrique Dias (Product Owner) · **Última revisão:** 2026-10-28

O backlog vivo está no GitHub Projects: [Backlog](https://github.com/users/Zineira/projects/3). Este documento resume os épicos, as histórias, a escala de estimativa e o plano de release. Cada história abaixo está escrita para poder ser copiada diretamente para uma issue.

## Abstração do produto

Resumo do modelo em que o backlog se baseia. O detalhe fica em [04-domain-model.md](04-domain-model.md) e [05-architecture-and-technology.md](05-architecture-and-technology.md).

**Atores**

| Ator | O que faz |
|---|---|
| Membro da comunidade (estudante, docente, funcionário) | Regista o que perdeu, recebe sugestões, reclama e levanta o objeto; pode também comunicar que encontrou algo |
| Vigilante da portaria | Funcionário da empresa de segurança contratada pelo ISEP, que hoje já gere os achados na portaria [R1]. Regista os objetos entregues, guarda-os, valida reclamações e faz a entrega |
| Administrador | Gere utilizadores, papéis e parâmetros (prazos de retenção, categorias) |
| Sistema de correspondência (IA + regras) | Sugere correspondências entre perdidos e encontrados; nunca decide sozinho |

**Conceitos e ciclo de vida**

| Conceito | Estados |
|---|---|
| Registo de perda | Aberto → Com sugestões → Em reclamação → Resolvido · Cancelado · Expirado |
| Objeto encontrado | Em custódia → Reclamado → Entregue · Doado · Descartado |
| Sugestão de correspondência | Proposta → Aceite pelo dono · Rejeitada · Obsoleta (origem: IA ou regras) |
| Reclamação | Pendente → Aprovada → Concluída · Rejeitada |

**Fluxo principal:** perda registada → objeto encontrado registado pelo vigilante → correspondência sugerida de forma assíncrona → dono notificado → dono reclama respondendo a perguntas de verificação → vigilante aprova → entrega na portaria.

**Princípios que vêm do enunciado e do feedback:**

- A IA sugere e as pessoas decidem: nenhuma entrega acontece sem aprovação do vigilante.
- Se a IA falhar, a correspondência por regras continua a funcionar (fallback) e serve de baseline na avaliação.
- **FB-01 (bots e pedidos visíveis):** os objetos encontrados não são públicos com todo o detalhe. Marcas, conteúdo e números de série ficam privados e servem para verificar a posse; o acesso exige autenticação e as tentativas são limitadas.

## Base em evidência

Ligação entre a [análise de concorrência](../research/README.md) e o backlog. `[Rn]` é a fonte n dessa análise; o que ainda não foi verificado está marcado como hipótese.

| O que a pesquisa encontrou | Consequência no backlog |
|---|---|
| Os achados do ISEP ficam hoje na portaria, geridos pela empresa de segurança contratada; a Portaria H está aberta 24 h [R1] | O ator operacional é o **vigilante da portaria** (US-08, US-21, US-24, US-26). A adoção por uma empresa externa é um risco a validar na visita à portaria |
| [Hipótese] O registo é manual e quem perdeu tem de ir perguntar à portaria [R1] | Justifica o registo de perdas e as notificações (EP-02, EP-05). Confirmar na visita |
| Há publicações e páginas falsas de "perdidos e achados" em redes sociais [R2] | Verificação de posse com detalhes privados e limite de tentativas (EP-06, FB-01) |
| O portal de perdidos e achados do MAI esconde os dados do dono e mostra só a localização [R4]; exige prova de propriedade [R3] | Catálogo de encontrados com informação reduzida (US-22) e perguntas de verificação (US-20) |
| O regulamento da FCTUC define prazos e destino para objetos não reclamados [R5] | Referência para os prazos de retenção (US-25) |
| Concorrentes diretos (Crowdfind, FoundFastApp, Chargerback) já fazem matching, e a FoundFastApp cria a ficha com IA a partir da foto [R6][R9][R11] | O matching não diferencia só por si. A diferenciação está no contexto do campus, na privacidade e verificação de posse, e na decisão humana com fallback sem IA (EP-04, EP-06) |
| A Crowdfind tem chat entre as partes [R6] | Mantém-se fora do âmbito por expor identidades; o vigilante faz a mediação |
| Nenhum concorrente direto tem presença conhecida em Portugal [R6][R9][R11] | Reforça a oportunidade; validar com a visita à portaria e o inquérito aos alunos |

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
- A velocidade do Sprint B ainda é desconhecida. A capacidade indicada no plano de release é uma **hipótese** a calibrar no fim do Sprint B.

## Divisão por fatias verticais

Cada pessoa é dona de uma **fatia vertical**: uma parte da jornada feita de ponta a ponta, com interface, API, dados, eventos, testes e observabilidade. Ninguém fica à espera de outra camada para entregar, e cada história fica pronta por quem a começou. Os nomes ficam em [team.md](../governance/team.md).

| Fatia | Nome | O que inclui | Épicos | Sprint B | Sprint C |
|---|---|---|---|---|---|
| F1 | Perdas e acompanhamento | Registar e acompanhar perdas, escolher o local no catálogo de espaços, participação, usabilidade e acessibilidade | EP-02, EP-09, EP-10 | US-05, US-06, US-30, EN-07, EN-09 · **18** | US-04, US-07, US-28, US-29, EV-03, EV-04 · **16** |
| F2 | Portaria e identidade | Login e papéis, registo de encontrados, inventário e indicadores da portaria, logs | EP-01, EP-03, EP-08 | US-01, US-02, US-08, US-26, EN-05, EV-10 · **20** | US-03, US-09, US-10, US-27, EN-10 · **16** |
| F3 | Reclamação e entrega | Verificação de posse, decisão do vigilante, entrega, retenção, proteção contra abuso (FB-01), deploy | EP-06, EP-07 | US-20, US-21, US-24, EN-03, EN-06 · **19** | US-22, US-23, US-25, EV-05 · **14** |
| F4 | Correspondência e IA | Extração, sugestões, regras como fallback e baseline, salvaguardas da IA, modo degradado | EP-04 | US-11, US-12, US-13, US-15, EN-08 · **23** | US-14, US-16, EV-02, EV-08 · **12** |
| F5 | Notificações e plataforma | Emails e notificações, broker de eventos, CI, backups, desempenho, dataset de avaliação | EP-05, EP-11 | US-17, EN-02, EN-04, EV-01 · **18** | US-18, US-19, EN-11, EV-06 · **10** |
| Todas | Entrega final | Limitações, roadmap, pitch e demonstração (o PO coordena) | EP-12 | — | EV-07, EV-09 · **5** |

O F4 tem mais pontos no Sprint B e menos no C, porque a IA é o maior risco e tem de chegar cedo. Se o Sprint B não couber, a US-11 (F4) sai primeiro.

**Regras para não criar dependências entre fatias**

1. **A base comum fica feita antes do Sprint B.** O walking skeleton (EN-01) deixa prontos a estrutura dos serviços, a base de dados, o broker e o login simulado; cada fatia constrói em cima disso.
2. **Primeiro os contratos, depois o código.** No 1.º dia do Sprint B, cada fatia publica a API que expõe (OpenAPI) e os eventos que produz: `LostItemReported` (F1), `FoundItemRegistered` (F2), `MatchSuggested` (F4), `ClaimDecided` (F3). Uma alteração a um contrato publicado obriga a avisar quem o consome.
3. **Ninguém espera pelo trabalho de outra fatia: usa dados de teste ou um stub.** O F4 testa com eventos falsos antes de o F1 e o F2 estarem prontos, o F3 parte de sugestões criadas por seed e o F5 consome um `MatchSuggested` simulado.
4. **Cada fatia trata dos seus dados.** Só escreve nas suas tabelas; aos dados das outras acede por API ou por evento, nunca diretamente.
5. **O que é transversal tem um dono, mas segue regras comuns.** O F2 define o formato dos logs e do correlation ID, o F3 os health checks e o F5 o CI. Cada fatia aplica essas regras ao seu próprio código.

## Épicos

| ID | Épico | Descrição | Prioridade | Sprint | Fatia | Pontos |
|---|---|---|---|---|---|---|
| EP-00 | Descoberta e desenho | Entregáveis do Sprint A: research, visão, desenho técnico, ADRs e walking skeleton | Must | A | PO, F2 a F5 | 38 |
| EP-01 | Identidade e acessos | Autenticação simulada, papéis, auditoria e gestão dos próprios dados | Must | B, C | F2 | 12 |
| EP-02 | Registo de perdas | Quem perdeu regista o objeto e acompanha o caso | Must | B, C | F1 | 10 |
| EP-03 | Objetos encontrados e custódia | O vigilante (ou quem encontrou) regista o objeto e o local onde está guardado | Must | B, C | F2 | 10 |
| EP-04 | Correspondência assistida por IA | Extração de atributos, sugestões com explicação, baseline por regras e salvaguardas | Must | B, C | F4 | 26 |
| EP-05 | Notificações | Avisar o dono de forma assíncrona, fiável e configurável | Must | B, C | F5 | 10 |
| EP-06 | Reclamação e verificação de posse | Provar que o objeto é seu sem expor detalhes a terceiros (FB-01) | Must | B, C | F3 | 14 |
| EP-07 | Entrega e retenção | Entregar na portaria, fechar os casos e aplicar prazos de retenção | Must | B, C | F3 | 8 |
| EP-08 | Gestão da portaria | Inventário e indicadores para a portaria | Must | B, C | F2 | 8 |
| EP-09 | Participação e reconhecimento | Mecanismo de participação construtiva (enunciado 5.5) | Must | C | F1 | 5 |
| EP-10 | Integração com o catálogo de espaços | Locais do campus a partir de um simulador do sistema de gestão de espaços | Must | B | F1 | 5 |
| EP-11 | Plataforma e operação | CI/CD, deploy em containers, eventos, observabilidade e modo degradado | Must | B, C | Todas (base: F5) | 33 |
| EP-12 | Avaliação e entrega final | Avaliação de IA, usabilidade, acessibilidade, segurança, desempenho e apresentação | Must | B, C | Todas | 30 |

## Histórias de utilizador e itens do backlog

Formato: **ID · título · pontos · prioridade · sprint · fatia**. As histórias (`story`) seguem "Como … quero … para …"; os itens técnicos (`task`) descrevem o resultado esperado.

### EP-00 Descoberta e desenho (Sprint A)

Itens `task`, um por entregável do Sprint A (ver [correspondência com o enunciado](../README.md)).

| ID | Item | Documento | Pontos | Fatia |
|---|---|---|---|---|
| SA-01 | Análise de mercado e concorrência (issue #4) | `research/` | 3 | PO |
| SA-02 | Research com utilizadores: plano, entrevistas ou inquérito, resultados e limitações | `research/` | 5 | PO |
| SA-03 | Visão do produto, MVP, métricas e mecanismo de participação | 01 | 3 | PO |
| SA-04 | Personas e mapa de stakeholders | 02 | 2 | PO |
| SA-05 | Jornada principal e secundárias | 03 | 2 | PO |
| SA-06 | Modelo de domínio | 04 | 3 | F2 |
| SA-07 | Arquitetura, API, workflow assíncrono, integração e deployment | 05 | 5 | F5 |
| SA-08 | ADRs das decisões pendentes | `adr/` | 3 | F5 |
| SA-09 | Pressupostos, riscos, dependências e custos de operação | 06, 07 | 2 | PO |
| SA-10 | NFRs mensuráveis | 08 | 1 | F3 |
| SA-11 | Avaliação de IA responsável | 11 | 2 | F4 |
| SA-12 | Segurança e privacidade, incluindo resposta ao FB-01 | 12 | 2 | F3 |
| EN-01 | Walking skeleton: web → API → base de dados, build automático, um teste e deploy em container | 13 | 5 | F5 |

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
Como administrador, quero um registo de quem viu detalhes privados, aprovou reclamações ou entregou objetos para poder investigar abusos.
- Cada ação sensível grava quem, quando, o quê e o correlation ID.
- O registo não pode ser alterado pela aplicação e é consultável pelo administrador.

**US-04 · Ver e apagar os meus dados · 3 · Should · C · F1**
Como membro da comunidade, quero ver e apagar os meus dados para controlar o que o sistema guarda sobre mim.
- Consigo exportar e apagar os meus registos que não estejam em reclamação ativa.
- Ao apagar, os dados pessoais são removidos ou anonimizados; os dados estatísticos mantêm-se.

### EP-02 Registo de perdas

**US-05 · Registar um objeto perdido · 5 · Must · B · F1**
Como estudante que perdeu um objeto, quero descrevê-lo e dizer onde e quando o perdi para que o sistema o procure por mim.
- Campos: categoria, descrição, local (catálogo de espaços, US-30), data ou intervalo, foto opcional.
- Campos privados para verificação (por exemplo, marcas, conteúdo, número de série), indicados como "não mostrado a ninguém".
- Validação no cliente e na API, com mensagens acessíveis.
- Ao gravar é publicado o evento `LostItemReported` para a correspondência.

**US-06 · Acompanhar os meus registos · 3 · Must · B · F1**
Como quem perdeu um objeto, quero ver o estado de cada registo para saber se há novidades sem ter de ir à portaria.
- Lista com o estado (Aberto, Com sugestões, Em reclamação, Resolvido, Cancelado, Expirado) e a data da última alteração.
- Enquanto a correspondência está a correr, o ecrã mostra "a procurar correspondências" (consistência eventual).

**US-07 · Editar ou cancelar um registo de perda · 2 · Should · C · F1**
Como quem perdeu um objeto, quero corrigir ou cancelar o registo para não receber sugestões inúteis.
- Editar volta a correr a correspondência.
- Cancelar marca as sugestões pendentes como obsoletas.

### EP-03 Objetos encontrados e custódia

**US-08 · Vigilante regista objeto entregue na portaria · 5 · Must · B · F2**
Como vigilante da portaria, quero registar um objeto entregue com fotos e detalhes para que possa ser devolvido ao dono.
- Campos: categoria, descrição, local e data em que foi encontrado, fotos e detalhes privados.
- É gerado um código de custódia para etiquetar o objeto.
- Ao gravar é publicado o evento `FoundItemRegistered`.

**US-09 · Comunicar que encontrei um objeto · 3 · Should · C · F2**
Como quem encontrou um objeto, quero comunicar onde o deixei para que o dono o consiga recuperar.
- O registo fica "por confirmar" até o vigilante receber o objeto na portaria.
- Só depois da confirmação entra na correspondência.

**US-10 · Atualizar a localização de custódia · 2 · Could · C · F2**
Como vigilante, quero indicar onde o objeto está guardado para o encontrar rapidamente na entrega.

### EP-04 Correspondência assistida por IA

**US-11 · Extrair atributos estruturados da descrição · 5 · Should · B · F4**
Como vigilante, quero que a descrição livre seja convertida em atributos (tipo, cor, marca, características) para comparar objetos com mais facilidade.
- Corre de forma assíncrona depois do registo.
- Os atributos aparecem como "sugerido pela IA" e podem ser corrigidos; a correção fica guardada.
- Se a IA falhar, o registo fica válido só com os dados introduzidos.

**US-12 · Sugerir correspondências com explicação · 8 · Must · B · F4**
Como quem perdeu um objeto, quero receber possíveis correspondências com uma explicação para decidir se vale a pena reclamar.
- Para cada novo registo (perda ou encontrado), o worker calcula candidatos e grava sugestões com pontuação, explicação e origem (IA ou regras).
- O processamento é idempotente: o mesmo evento recebido duas vezes não cria sugestões duplicadas.
- A sugestão é apresentada como "possível correspondência", nunca como confirmação.
- O dono vê apenas a informação reduzida do objeto encontrado (categoria, zona, data), nunca os detalhes privados.

**US-13 · Correspondência por regras como baseline e fallback · 5 · Must · B · F4**
Como vigilante, quero que a correspondência continue quando a IA está indisponível para que o serviço não pare.
- Regras: mesma categoria, local próximo, janela temporal e palavras-chave em comum.
- Se o fornecedor de IA falhar ou exceder o tempo limite, usa as regras e marca a origem.
- A interface indica "sugestões sem IA" enquanto o fallback está ativo.
- As mesmas regras servem de baseline na avaliação (EV-02).

**US-14 · Rejeitar uma sugestão · 2 · Should · C · F4**
Como quem perdeu um objeto, quero marcar uma sugestão como "não é meu" para não a voltar a ver.
- A rejeição é guardada e usada como dado de avaliação.

**US-15 · Proteger o prompt e os dados pessoais · 3 · Must · B · F4**
Como responsável pela privacidade, quero que só a informação necessária chegue ao fornecedor de IA para evitar fugas de dados e prompt injection.
- Os detalhes privados e os dados pessoais não são enviados ao LLM.
- O texto do utilizador é tratado como dado e não como instrução; a resposta é validada contra um esquema.
- Existem casos adversos de prompt injection no dataset de avaliação.

**US-16 · Detetar registos duplicados · 3 · Could · C · F4**
Como vigilante, quero ser avisado quando o mesmo objeto foi registado duas vezes para não ter inventário duplicado.

### EP-05 Notificações

**US-17 · Notificar por email uma possível correspondência · 5 · Must · B · F5**
Como quem perdeu um objeto, quero ser avisado por email quando houver uma possível correspondência para agir rapidamente.
- Disparado de forma assíncrona pelo evento `MatchSuggested`.
- Retries com backoff; ao falhar sempre, a mensagem vai para uma dead-letter queue e fica visível nos logs.
- Não envia duas vezes a mesma notificação (idempotência).
- O email não contém detalhes do objeto, só um link para a aplicação.

**US-18 · Centro de notificações na aplicação · 3 · Should · C · F5**
Como membro, quero ver as notificações na aplicação para não depender do email.

**US-19 · Preferências de notificação · 2 · Could · C · F5**
Como membro, quero escolher como e quando sou notificado para não receber mensagens a mais.

### EP-06 Reclamação e verificação de posse

**US-20 · Reclamar um objeto respondendo a perguntas de verificação · 5 · Must · B · F3**
Como quem perdeu um objeto, quero provar que é meu respondendo a perguntas sobre detalhes não publicados para o poder levantar.
- A partir de uma sugestão, o dono responde a perguntas geradas a partir dos campos privados do objeto encontrado.
- As respostas ficam guardadas na reclamação, com estado Pendente.
- Um objeto só pode ter uma reclamação ativa de cada utilizador.

**US-21 · Vigilante decide uma reclamação · 3 · Must · B · F3**
Como vigilante, quero comparar as respostas com os detalhes privados e aprovar ou rejeitar para entregar o objeto à pessoa certa.
- O vigilante vê as respostas lado a lado com os detalhes privados.
- Aprovar gera um código de levantamento; rejeitar exige um motivo e notifica o reclamante.

**US-22 · Catálogo de encontrados com informação reduzida · 3 · Should · C · F3**
Como membro, quero pesquisar objetos encontrados sem ver detalhes que permitam reclamações falsas, para procurar mesmo sem registo de perda.
- Só para utilizadores autenticados; mostra categoria, zona e data, sem fotos completas nem detalhes privados.

**US-23 · Limitar tentativas de reclamação e pesquisa · 3 · Should · C · F3**
Como vigilante, quero que contas ou bots que tentem adivinhar respostas sejam bloqueados para proteger os objetos (FB-01).
- Limite de pedidos por utilizador e por IP; bloqueio temporário após N reclamações falhadas.
- Bloqueios ficam registados na auditoria (US-03).

### EP-07 Entrega e retenção

**US-24 · Registar a entrega na portaria · 3 · Must · B · F3**
Como vigilante, quero registar a entrega com o código de levantamento para fechar o caso.
- Confirma o código e a identidade do utilizador autenticado.
- Fecha a reclamação, o objeto encontrado (Entregue) e o registo de perda (Resolvido).

**US-25 · Aplicar prazos de retenção · 5 · Should · C · F3**
Como administrador, quero que objetos não reclamados e dados antigos sejam tratados automaticamente para cumprir a política de retenção.
- Tarefa agendada assíncrona marca objetos para doação ou descarte depois do prazo configurado.
- Os dados pessoais de casos fechados são anonimizados depois do prazo definido em [12-security-and-privacy.md](12-security-and-privacy.md).

### EP-08 Gestão da portaria

**US-26 · Inventário da portaria · 3 · Must · B · F2**
Como vigilante, quero listar e filtrar os objetos em custódia para saber o que tenho e o que está em reclamação.
- Filtros por estado, categoria e data; pesquisa por código de custódia.

**US-27 · Indicadores do serviço · 5 · Should · C · F2**
Como responsável da segurança do ISEP, quero ver a taxa de devolução e o tempo até à devolução para saber se o serviço melhorou.
- Mostra as métricas de sucesso definidas em [01-product-vision.md](01-product-vision.md), incluindo a percentagem de sugestões aceites (IA vs regras).

### EP-09 Participação e reconhecimento

**US-28 · Agradecer a quem encontrou · 2 · Must · C · F1**
Como quem recuperou um objeto, quero enviar um agradecimento a quem o encontrou para reconhecer o gesto.
- Opcional e anónimo nos dois sentidos; não revela identidades.

**US-29 · Histórico das minhas contribuições · 3 · Could · C · F1**
Como quem entrega objetos encontrados, quero ver quantos objetos ajudei a devolver para me sentir motivado a continuar.
- Opt-in, visível só para o próprio, sem rankings públicos.

### EP-10 Integração com o catálogo de espaços

**US-30 · Escolher o local a partir do catálogo de espaços · 5 · Must · B · F1**
Como membro, quero escolher o edifício e a sala de uma lista para que a correspondência por local seja fiável.
- Os espaços vêm de um simulador do sistema de gestão de espaços do ISEP (integração externa).
- Os dados são guardados em cache; se o sistema estiver indisponível ou devolver dados inválidos, usa a cache ou aceita texto livre e assinala-o.

### EP-11 Plataforma e operação

| ID | Item | Resultado esperado | Pontos | Prioridade | Sprint | Fatia |
|---|---|---|---|---|---|---|
| EN-01 | Walking skeleton | Ver EP-00 | 5 | Must | A | F5 |
| EN-02 | Pipeline de CI | Build, testes, análise estática, verificação de dependências e imagem de container em cada PR | 5 | Must | B | F5 |
| EN-03 | Deploy contínuo | Deploy automático da `main` num ambiente acessível, com configuração por ambiente, segredos fora do repositório e rollback documentado | 5 | Must | B | F3 |
| EN-04 | Infraestrutura de eventos | Broker com retries, dead-letter queue e consumidores idempotentes | 5 | Must | B | F5 |
| EN-05 | Logs estruturados e correlation ID | Logs JSON com o mesmo correlation ID entre API, broker e worker | 3 | Must | B | F2 |
| EN-06 | Health checks e métricas | Endpoints de health por serviço e métricas iniciais (pedidos, erros, latência, fila, chamadas à IA) | 3 | Must | B | F3 |
| EN-07 | Contratos de API | OpenAPI de cada serviço, publicado e validado no CI | 2 | Must | B | F1 |
| EN-08 | Demonstração de modo degradado | Guião reproduzível: IA desligada → fallback por regras; email em baixo → notificações em fila | 2 | Must | B | F4 |
| EN-09 | Testes E2E da jornada principal | Da perda à entrega, a correr no CI | 3 | Must | B | F1 |
| EN-10 | Dashboard operacional | SLIs do produto (taxa de erro, latência, tamanho da fila, disponibilidade da IA) | 3 | Must | C | F2 |
| EN-11 | Backup e recuperação | Backup da base de dados e procedimento de reposição testado | 2 | Should | C | F5 |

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
| EV-10 | Plano de testes justificado (tipos escolhidos e o que fica por testar) | 3 | Must | B | F2 |

## Plano de release inicial

| Sprint | Entrega | Objetivo do sprint | Épicos | Pontos planeados |
|---|---|---|---|---|
| A | 2026-11-01 | Mostrar que o problema é real e que o MVP proposto é a mais pequena experiência credível, com um walking skeleton a correr | EP-00 | 38 |
| B | 2026-12-06 | Pôr a jornada principal a funcionar de ponta a ponta e em produção: perda → encontrado → sugestão → notificação → reclamação → entrega, com fallback sem IA | EP-01 a EP-08, EP-10, EP-11, EP-12 (EV-01, EV-10) | 98 |
| C | 2027-01-03 | Avaliar, reforçar e apresentar: avaliação de IA, segurança contra abuso (FB-01), retenção, participação e operação | EP-01 a EP-09, EP-11, EP-12 | 73 |

**Capacidade (hipótese):** o Sprint B tem 98 pontos planeados (93 `Must` e 5 `Should`). Se a velocidade medida a meio do sprint mostrar que não cabe, sai primeiro a única `Should` do Sprint B (US-11, 5 pts) e depois simplificam-se as `Must` sem as remover (por exemplo, US-26 sem filtros). O total do Sprint C é revisto com a velocidade real do Sprint B.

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
| Chat entre dono e quem encontrou | Expõe identidades e abre espaço a abuso; o vigilante faz a mediação |
| Pesquisa por semelhança de imagem | Custo e incerteza altos para o MVP; reavaliar depois da avaliação de IA |
| Recompensas monetárias e rankings públicos | Sem ligação clara aos resultados e com risco de manipulação (enunciado 5.5) |
