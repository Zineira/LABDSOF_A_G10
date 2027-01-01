# Avaliação de segurança e privacidade

**Estado:** Em revisão · **Responsável:** Francisco Leal · **Última revisão:** 2027-01-01

Entregável 9 do Sprint A (secção 7.1.2 do enunciado). Avalia o desenho proposto para o MVP: modelo de ameaças inicial, dados sensíveis, requisitos de controlo de acessos, medidas de minimização de dados e considerações de retenção. No Sprint C, a [revisão de segurança](#revisão-de-segurança-do-sprint-c) comparou este desenho com o que foi construído (EV-05).

**Índice**

1. [Initial threat model](#initial-threat-model) · [Componentes](#componentes) · [Diagrama de fluxo de dados](#diagrama-de-fluxo-de-dados) · [Ameaças](#ameaças) · [Limites contra abuso](#limites-contra-abuso)
2. [Sensitive data](#sensitive-data)
3. [Access-control requirements](#access-control-requirements)
4. [Revisão de segurança do Sprint C](#revisão-de-segurança-do-sprint-c) · [Estado de T-01 a T-20](#estado-de-t-01-a-t-20) · [Ameaças novas](#ameaças-novas) · [O que fica aberto](#o-que-fica-aberto)
5. [Data-minimization measures](#data-minimization-measures)
6. [Retention considerations](#retention-considerations)

## Initial threat model

### Componentes

| Componente | O que faz | Dados pessoais |
|---|---|---|
| web (Next.js) | Páginas do membro (assistente, formulário e estado do registo), do vigilante e do administrador. Só o servidor Next.js chama a api | Em trânsito |
| api (NestJS) | Registos de perda, objetos encontrados, confirmações e entregas no balcão, login simulado, notificações, auditoria e autorização por papel. Grava o registo de perda no fim da conversa | Sim |
| worker (NestJS) | Conduz a conversa do assistente, sem acesso ao inventário e sem nunca dizer se há correspondência. No Sprint B, extrai atributos e calcula candidatos com IA ou, em fallback, com regras | Conversa e descrições, sem identidade |
| PostgreSQL | Um schema por componente: `cases` (api) e `matching` (worker). O worker só escreve no seu schema, a projeção e as pontuações; as sugestões publicadas ficam na api ([ADR-004](../adr/ADR-004-base-de-dados.md)) | Em `cases`; `matching` só tem campos públicos |
| RabbitMQ (Sprint B) | Transporta `LostItemReported`, `FoundItemRegistered`, `MatchSuggested`, `SuggestionValidated` e `ClaimDecided` | IDs e campos públicos, sem identidade nem detalhes privados |
| ollama ([ADR-001](../adr/ADR-001-modelo-de-linguagem-local.md)) | Corre o modelo na mesma máquina; nenhum texto sai da plataforma | Texto minimizado, sem identidade |
| Catálogo de espaços (simulado) | Lista de edifícios e salas, para normalizar o local | Não |
| Fornecedor de email (externo) | Entrega os emails | Email do destinatário |

Os componentes são os do [doc 05](05-architecture-and-technology.md#containers-e-componentes). O login simulado e as notificações são responsabilidades da api, e o assistente é uma responsabilidade do worker. Por isso aparecem nas ameaças, mas não têm componente próprio.

### Diagrama de fluxo de dados


```mermaid
flowchart LR
  subgraph U["Utilizadores (internet)"]
    M[Membro da comunidade]
    V[Vigilante da portaria]
    AD[Administrador]
  end
  subgraph P["Plataforma (rede interna)"]
    W[web<br/>Next.js]
    A[api<br/>NestJS]
    DB[(PostgreSQL)]
    Q[[RabbitMQ]]
    WK[worker<br/>NestJS]
    LLM[ollama<br/>modelo local]
    SP[Catálogo de espaços<br/>simulado]
  end
  subgraph X["Serviços externos"]
    MAIL[Fornecedor de email]
  end
  M -- "pedidos (HTTPS)" --> W
  V -- "objetos, fotos, validações, confirmações, entregas" --> W
  AD -- "papéis, auditoria" --> W
  W -- "login e pedidos com o token do utilizador" --> A
  A -- "POST /chat: mensagem e rascunho, sem identidade" --> WK
  WK -- "conversa e descrições, sem identidade" --> LLM
  A -- "SQL (schema cases)" --> DB
  WK -- "SQL (só schema matching)" --> DB
  A -- "LostItemReported, FoundItemRegistered, SuggestionValidated, ClaimDecided" --> Q
  Q -- "LostItemReported, FoundItemRegistered, ClaimDecided" --> WK
  WK -- "MatchSuggested" --> Q
  Q -- "MatchSuggested, SuggestionValidated, ClaimDecided" --> A
  A -- "edifícios e salas" --> SP
  A -- "SuggestionValidated: email com o balcão e o código do caso" --> MAIL
```

### Ameaças

**Método:** STRIDE aplicado a cada componente e fluxo do diagrama. **S**poofing, **T**ampering, **R**epudiation, **I**nformation disclosure, **D**enial of service, **E**levation of privilege. O impacto e a probabilidade são estimativas qualitativas da equipa, não medições. A coluna "Backlog" indica os itens onde a mitigação fica registada.

| ID | Ameaça | Onde | Impacto | Prob. | Mitigação | Backlog |
|---|---|---|---|---|---|---|
| T-01 | **S** · Reclamação fraudulenta: alguém descreve um objeto que não é seu | Balcão, entrega | Alto | Média | O vigilante faz a confirmação final no balcão, com perguntas sobre detalhes privados que nunca são mostrados nem pedidos pelo assistente; entrega com código do caso e identidade confirmada ou, se a pessoa vier sem aviso, sem código, registada como "sem aviso" e com a posse e a identidade confirmadas; bloqueio depois de tentativas falhadas | US-21, US-23, US-24 |
| T-02 | **I** · (FB-01) Bots ou contas recolhem o inventário de objetos encontrados para preparar reclamações falsas | Aplicação web, assistente, API | Alto | Alta, sem medidas | Os membros nunca veem objetos encontrados: não há catálogo nem listagens; o assistente não tem acesso ao inventário; o aviso de correspondência não tem detalhes do objeto; login obrigatório; limites por utilizador e por IP | US-01, US-02, US-05, US-17, US-23 |
| T-03 | **I** · (FB-01) Registos de perda visíveis permitem contactar o dono como falso achador e pedir-lhe dinheiro ou dados, como fazem as páginas falsas de perdidos e achados nas redes sociais [R2] | Registos de perda | Alto | Média | Os registos de perda só são visíveis para o dono; não há chat entre pessoas nem troca de contactos; os avisos chegam só pela plataforma | US-02, US-06, US-17 |
| T-04 | **I** · Detalhes privados ou fotos (com documentos, cartões ou caras) ficam visíveis para membros | API, avisos | Alto | Média | Objetos encontrados, detalhes privados e fotos só para o vigilante, com as regras na API (403); avisos sem detalhes do objeto | US-02, US-17 |
| T-05 | **I** · Dados pessoais ou detalhes privados enviados ao fornecedor de LLM, que os pode guardar ou usar para treino | Worker → LLM | Médio | Baixa com o modelo local; volta a Média se se adotar um fornecedor externo (ADR-001) | Só a conversa, a categoria, as descrições e os atributos vão para o LLM, sem identidade nem os detalhes privados do objeto encontrado. Na conversa, a resposta sobre os detalhes não vai para o modelo; na correspondência, faz parte da descrição da perda; o assistente não pede detalhes privados e avisa para não escrever n.ºs de documentos ou de cartões, nem dados de saúde; o modelo corre na plataforma (ADR-001). Se se adotar um fornecedor externo: sem treino com os dados do cliente e, se possível, com processamento na UE | US-05, US-15; ADR-001 |
| T-06 | **T** · Prompt injection: uma mensagem ao assistente ou uma descrição com instruções tenta forçar uma correspondência ou extrair dados | Worker → LLM | Médio | Média | O texto do utilizador é tratado como dado; a resposta é validada contra um esquema; o assistente e o modelo não têm ferramentas nem acesso ao inventário; a correspondência nunca é uma confirmação e quem decide é o vigilante no balcão; casos adversos no dataset de avaliação | US-05, US-12, US-15, US-21, EV-01, EV-02 |
| T-07 | **E** · Um membro acede a registos de perda ou avisos de outra pessoa (trocando o ID no pedido) ou a funções do vigilante ou do administrador | api | Alto | Média | Autorização na API em todos os endpoints (papel e dono do recurso), negada por omissão; IDs não sequenciais (UUID); testes de integração por papel | US-02, EV-10 |
| T-08 | **R** · Disputa sobre quem levantou um objeto, quem confirmou a posse no balcão ou quem viu os detalhes privados | Entrega, decisão | Médio | Baixa | Entrega com vigilante autenticado e com código do caso ou, sem aviso, registada como "sem aviso"; correlation ID nos logs; a partir do Sprint C, auditoria que a aplicação não consegue alterar | US-03, US-24, EN-05 |
| T-09 | **E** · Abuso interno: um vigilante (de uma empresa externa [R1]) consulta detalhes privados sem necessidade, entrega o objeto a quem não devia ou cede a engenharia social na portaria | Portaria | Alto | Baixa | Entrega com identidade confirmada e com código do caso ou, sem aviso, registada como "sem aviso"; a rejeição exige motivo; a partir do Sprint C, auditoria das consultas, aprovações e entregas; o administrador não vê detalhes privados | US-03, US-21, US-24 |
| T-10 | **D** · Conversas ou registos falsos em massa, que poluem as correspondências e fazem subir o custo da IA | Assistente, worker, LLM | Médio | Média | Login obrigatório; limites por utilizador e por IP; limite de mensagens por conversa ; teto diário de pedidos ao LLM, acima do qual se usam as regras ; objetos comunicados por membros só entram na correspondência depois de o vigilante os receber | US-01, US-09, US-13, US-23 |
| T-11 | **S** · O login simulado fica ativo fora da demonstração, ou uma sessão é roubada | Login, aplicação web | Alto | Baixa | Login simulado só com uma flag de ambiente de desenvolvimento ou demonstração; HTTPS; cookies `HttpOnly`, `Secure` e `SameSite`; a troca pelo SSO fica descrita no [ADR-007](../adr/ADR-007-autenticacao.md). O servidor da demo tem o login simulado ligado, mas pede uma credencial partilhada antes de qualquer página, só dada à equipa e aos docentes (#254, [deploy](../sprint-b/11-deploy-no-servidor-de-demo.md#credencial-partilhada)). O login simulado é um risco aceite no MVP | US-01, #254 |
| T-12 | **T** · Eventos forjados, repetidos ou duplicados no broker (ex.: um `ClaimDecided` falso) | RabbitMQ, worker, api | Médio | Baixa | Broker só na rede interna, com credenciais (hoje a api e o worker usam as mesmas); payload validado; consumidores idempotentes; o que falha sempre vai para a dead-letter queue | EN-04, US-12, US-17 |
| T-13 | **I** · Dados pessoais em logs, na dead-letter queue, em backups ou no dashboard | Logs, broker, backups | Médio | Média | Logs JSON só com IDs e correlation ID, sem o conteúdo dos registos; eventos só com IDs e campos públicos, sem identidade nem detalhes privados; backups com acesso restrito e rotação; dashboard só com valores agregados | EN-04, EN-05, EN-10, EN-11 |
| T-14 | **T** · O catálogo de espaços devolve dados inválidos ou está em baixo | api → catálogo de espaços | Baixo | Média | A resposta é validada; usa-se a cache; se o sistema falhar, aceita-se texto livre, assinalado como tal | US-30 |
| T-15 | **T** · Injeção de SQL ou dados malformados nos pedidos à API | api, BD | Alto | Baixa | Queries parametrizadas pelo Prisma; todos os DTOs são validados (`class-validator` com `whitelist`) e os campos desconhecidos são rejeitados | EN-01 |
| T-16 | **I** · Segredos (password da BD e credenciais do email) no repositório, nas imagens ou nos logs | Repositório, CI, containers | Alto | Média | `.env` fora do git, com `.env.example` sem valores reais; containers com utilizador não-root; segredos do deploy fora do repositório | EN-01, EN-03 |
| T-17 | **T** · Dependência maliciosa ou comprometida (supply chain) | Build, CI | Alto | Baixa | Lockfile; o pnpm só corre os install scripts aprovados (`allowBuilds`); verificação de dependências no CI | EN-01, EN-02 |
| T-18 | **S** · Phishing: emails falsos que imitam os avisos da plataforma para roubar credenciais | Notificações | Médio | Baixa | Os emails não têm detalhes do objeto encontrado, só a descrição da perda numa linha, o balcão, o código do caso e um link para a aplicação, e avisam que a plataforma nunca pede passwords nem pagamentos | US-17 |
| T-19 | **I** · (FB-01) Sondagem pelo assistente: um bot ou uma conta cria muitos registos de perda com descrições diferentes e usa os avisos de correspondência para descobrir que objetos estão em custódia | Assistente, notificações | Médio | Média | O assistente nunca diz durante a conversa se há correspondência; o aviso só sai depois de o vigilante validar a sugestão (US-14), o que trava a sondagem em massa; o aviso não tem detalhes do objeto; limite de registos de perda abertos por utilizador ; limites por utilizador e por IP; saber que um objeto existe não chega, porque a entrega exige os detalhes privados e a identidade no balcão | US-05, US-14, US-17, US-21, US-23, US-24 |
| T-20 | **I** · Quem guarda os objetos vê descrições de perdas de outras pessoas ao validar sugestões | Fila de sugestões | Médio | Média | Vê só a descrição, a categoria, o local e a data, sem nome nem email (US-12), e, a partir do Sprint C, cada consulta fica na auditoria (US-03) | US-03, US-12, US-14 |

### Limites contra abuso

O que a api recusa desde a US-23, contra as ameaças T-01, T-02, T-10 e T-19:

| Limite | Valor por omissão | Resposta | Variável |
|---|---|---|---|
| Pedidos por IP, com ou sem sessão | 300 por minuto | `429` | `LIMIT_IP_PER_MINUTE` |
| Mensagens ao assistente por pessoa | 10 por minuto e 100 por dia | `429` | `LIMIT_CHAT_PER_MINUTE`, `LIMIT_CHAT_PER_DAY` |
| Mensagens da mesma pessoa a correr ao mesmo tempo | 2 | `429` | `LIMIT_CHAT_CONCURRENT` |
| Perdas no estado «Aberto» por pessoa | 10 | `409` | `LIMIT_OPEN_LOST_REPORTS` |
| Posses rejeitadas no balcão à mesma pessoa | 3 em 24 h bloqueiam a pessoa durante 24 h | `409` | `LIMIT_DESK_REJECTIONS`, `LIMIT_DESK_LOCK_HOURS` |

Com `0`, o limite fica desligado. O `429` diz no cabeçalho `Retry-After` quantos segundos faltam. Cada bloqueio conta na métrica `abuse_blocks_total` e deixa uma linha de log com o utilizador, mas nunca com o IP (T-13).

O que estes limites não cobrem:

- **Uma pessoa sem perda registada.** No balcão, sem aviso e sem perda, a decisão não diz quem é a pessoa, por isso as rejeições dela não contam.
- **Reinícios e várias instâncias.** As contagens por IP e do assistente ficam na memória da api: recomeçam num deploy, e com mais do que uma instância cada uma conta à parte. As perdas abertas e as rejeições contam-se na base de dados.
- **Muitas pessoas atrás do mesmo IP.** A rede do ISEP pode sair por poucos IPs. O limite por IP é folgado por isso, e deve ser revisto com o uso real.
- **Auditoria.** Os bloqueios só passam para a auditoria quando ela existir (US-03).

## Sensitive data

| Dado | Onde | Para quê | Quem vê | Sensibilidade |
|---|---|---|---|---|
| Identidade (nome, email institucional, papel) | BD, a partir do login (US-01) | Associar registos de perda e entregas; notificar | O próprio; o vigilante, no balcão; o administrador | Média |
| Conversa com o assistente  | Modelo local, só em memória (ADR-001); não é guardada depois de criado o registo de perda  | Recolher a descrição do que se perdeu | O próprio; o LLM, sem identidade | Média: o membro pode escrever mais do que devia (dados de terceiros, de saúde, n.ºs de documentos) |
| Registo de perda, criado pelo assistente ou pelo formulário: categoria, descrição, local e data, sem foto (US-05, US-31) | BD | Correspondência | O dono; o vigilante, ao validar a sugestão (só descrição, categoria, local e data, sem nome nem email, US-12 e US-14) e no balcão; o worker, sem identidade | Média. A descrição pode revelar dados de terceiros ou de saúde (ex.: medicação), uma categoria especial do RGPD (art. 9.º) |
| Detalhes privados do objeto encontrado: marcas, conteúdo, n.º de série (US-08) | BD | Confirmar a posse no balcão (US-21) | Só o vigilante. O assistente não os pede e nunca vão para o LLM (US-15) | Alta: são o "segredo" que impede reclamações falsas |
| Objeto encontrado: categoria, descrição, local e data, fotos, código de custódia (US-08) | BD | Custódia e correspondência | Só o vigilante. Os membros nunca o veem  | Alta nas fotos, que podem mostrar documentos, cartões ou caras |
| Confirmação no balcão: decisão do vigilante e motivo da rejeição (US-21) | BD | Decidir a entrega | O membro (só o resultado) e o vigilante | Média |
| Código do caso e registo da entrega: quem levantou, quando, que vigilante, como confirmou a identidade (US-21, US-24) | BD | Fechar o caso e resolver disputas | O membro (só o código), o vigilante e o administrador (auditoria) | Média |
| Correspondências sugeridas (US-12) | BD: as pontuações no schema `matching` (worker) e as sugestões publicadas no schema `cases` (api) | Preparar a confirmação no balcão; avaliar a IA | Só o vigilante. O dono recebe só o aviso, sem detalhes do objeto | Média |
| Auditoria (US-03) e logs com correlation ID (EN-05) | BD e logs | Investigar abusos; diagnóstico | O administrador; a equipa de operação | Média |
| Notificações e preferências (US-17 a US-19) | BD; fornecedor de email: o email do dono e a descrição da perda numa linha, até 80 caracteres (US-36) | Avisar o dono e dizer-lhe a que perda se refere o aviso | O próprio | Média: a descrição é texto livre escrito pelo dono e pode ter dados pessoais; por isso vai cortada |
| Texto enviado ao LLM: conversa do assistente e descrições para a correspondência (US-11, US-12) | Modelo local, só em memória (ADR-001) | Conduzir a conversa, extrair atributos e comparar descrições | Só o modelo local | Média: sem identidade nem os detalhes privados do objeto encontrado (US-15). Na conversa, a resposta sobre os detalhes não vai para o modelo; na correspondência, faz parte da descrição da perda |
| Dead-letter queue (EN-04) e backups (EN-11) | Broker; armazenamento dos backups | Recuperar falhas | A equipa de operação | A dos dados que contêm |

## Access-control requirements

Princípios:

- Privilégio mínimo: cada papel e cada serviço só acede ao que o seu passo da jornada precisa.
- Acesso negado por omissão, com as regras na API e não só na interface (US-02).
- Cada papel é coberto por testes de integração nos endpoints sensíveis (US-02).

| Papel | O que pode fazer | Dados a que acede |
|---|---|---|
| Membro da comunidade (estudante, docente, funcionário) | Descrever ao assistente ou no formulário o que perdeu, o que cria um registo de perda (US-05, US-31); acompanhar, editar e cancelar os seus registos de perda (US-06, US-07); receber o aviso de possível correspondência e ir ao balcão (US-17); comunicar um objeto encontrado (US-09); ver, exportar e apagar os seus dados (US-04); agradecer a quem encontrou (US-28) | Os seus registos de perda e notificações. Nunca vê objetos encontrados nem correspondências  |
| Vigilante da portaria | Registar objetos encontrados com fotos e detalhes privados (US-08); confirmar objetos comunicados por membros (US-09); atualizar a custódia (US-10); consultar o inventário (US-26); corrigir atributos sugeridos pela IA (US-11); validar ou rejeitar sugestões antes de o dono ser avisado (US-14); fazer a confirmação final no balcão e decidir a entrega (US-21); registar entregas (US-24) | Os objetos em custódia, completos; a correspondência e o registo de perda ligado a ela, sem nome nem email ao validar a sugestão (US-12, US-14) e completo quando a pessoa vem ao balcão (US-20); a identidade de quem levanta |
| Administrador | Gerir utilizadores, papéis, categorias e prazos de retenção; consultar a auditoria (US-03) e os indicadores (US-27) | Configuração, auditoria e indicadores agregados. Não vê detalhes privados nem fotos  |
| Serviços internos (worker e, na api, as notificações e a tarefa de retenção) | Só o seu passo: o worker conduz a conversa, sem acesso ao inventário, lê os campos públicos que recebe por evento e escreve só no schema `matching`, publicando as sugestões como `MatchSuggested`; as notificações obtêm o email do destinatário; a tarefa de retenção anonimiza e apaga. É a api que grava o registo de perda | Nenhum acede às tabelas de outra fatia (regra 4 do backlog) |


**Autenticação e sessões:**

- **MVP:** login simulado (US-01), que o enunciado aceita (nota da secção 6.6). Identifica o utilizador e o papel (membro, vigilante ou administrador). Sem sessão válida, a API responde 401 e a aplicação redireciona para o login. Só fica ativo com uma flag de ambiente de desenvolvimento ou demonstração (T-11). A autorização por papel funciona da mesma forma com o login simulado, porque o enunciado proíbe desligar controlos de segurança para simplificar a demonstração (secção 11).
- **Alvo:** SSO do ISEP, com contas institucionais. Fica fora do âmbito do MVP e a troca é descrita no [ADR-007](../adr/ADR-007-autenticacao.md).
- **Serviço a serviço:** a aplicação web envia à API o token do utilizador, e a API não confia na aplicação web só por estar na mesma rede. O broker e a base de dados só estão na rede interna. Na base de dados, o worker tem um utilizador próprio, que só acede ao schema `matching` (EN-14); a api ainda usa o utilizador de administração (T-25) e o broker tem uma só credencial para os dois serviços (T-12).
- **Conta e consentimento:** cada utilizador vê, exporta e apaga os seus dados (US-04) e escolhe como é notificado (US-19). O histórico de contribuições é opt-in (US-29). A informação sobre o tratamento dos dados é mostrada no primeiro acesso (proposta, art. 13.º).

## Revisão de segurança do Sprint C

Feita a 2026-12-30 e atualizada a 2027-01-01 sobre a `main` (`3f76af2`), comparando cada ameaça com o código, a configuração e os testes (EV-05, #75). Junta o que o teste de segurança ao servidor da demo encontrou a 2026-12-06 (#254 a #257). Não é um teste de intrusão feito por terceiros. Os estados, o impacto e a probabilidade são uma proposta do responsável, a confirmar pela equipa na revisão do PR.

- **Mitigada:** as medidas previstas existem no código e há um teste ou outra evidência.
- **Parcial:** existe uma parte das medidas; a coluna diz o que falta.
- **Aberta:** a medida principal ainda não existe.

Os testes citados correm no CI. Salvo indicação em contrário, os `*.e2e-spec.ts` estão em `code/apps/api/test/`.

### Estado de T-01 a T-20

| ID | Estado | Evidência | O que falta |
|---|---|---|---|
| T-01 Reclamação fraudulenta | Parcial | Só o vigilante decide, a rejeição exige motivo, a aprovação exige a identidade e só há uma aprovação por objeto (`desk-confirmations.e2e-spec.ts`); as perguntas sugeridas não trazem a resposta (`cases.e2e-spec.ts`); três posses rejeitadas bloqueiam a pessoa (`abuse-limits.e2e-spec.ts`) | Quem vem sem aviso e sem perda registada não é identificado, e por isso não é bloqueado ([limites](#limites-contra-abuso)) |
| T-02 Recolha do inventário | Mitigada | Sem catálogo; um membro recebe 403 no inventário e nas sugestões (`roles.e2e-spec.ts`); o assistente não tem acesso ao inventário; limites por pessoa e por IP (`abuse-limits.e2e-spec.ts`, `ip-limit.spec.ts`) | — |
| T-03 Contactar o dono como falso achador | Mitigada | A perda de outro membro dá 404 (`roles.e2e-spec.ts`, `lost-items.e2e-spec.ts`); não há chat nem troca de contactos | — |
| T-04 Detalhes privados visíveis para membros | Mitigada | 403 para membros (`roles.e2e-spec.ts`); o aviso não tem detalhes do objeto (`match-notice.spec.ts`) | As fotos ainda não existem (US-08.2, #126): rever quando existirem |
| T-05 Dados pessoais enviados ao LLM | Mitigada | Modelo local; emails, telefones, NIF, IBAN e números de documentos saem do texto antes do prompt, e os detalhes privados nunca vão para o modelo (no worker, `personal-data.spec.ts`, `chat.service.spec.ts` e `ai-scorer.spec.ts`) | Um nome escrito no meio da descrição não é reconhecido. Risco baixo com o modelo local |
| T-06 Prompt injection | Parcial | O texto vai como dados, a resposta é validada contra um esquema, uma descrição com instruções é pontuada só pelas regras (`ai-scorer.spec.ts`) e quem decide é o vigilante | O filtro é uma lista de expressões e pode ser contornado. Falta medir com os casos adversos do dataset (EV-02, #72) |
| T-07 Acesso a dados ou funções de outros | Mitigada | 21 endpoints testados com e sem sessão e com os três papéis, mais a troca de ID (`roles.e2e-spec.ts`, `lost-items.e2e-spec.ts`, `notification-center.e2e-spec.ts`); editar e cancelar uma perda, testados por dono (`lost-items-edit-cancel.e2e-spec.ts`) | Um endpoint novo tem de ser acrescentado à lista à mão |
| T-08 Disputa sobre uma entrega | Parcial | Ficam gravados o vigilante que decidiu, o que entregou e quando (`desk-confirmations.e2e-spec.ts`); correlation ID nos logs (`logging.e2e-spec.ts`) | A auditoria que não se pode alterar e o registo de quem viu os detalhes privados (US-03, #33) |
| T-09 Abuso interno | Parcial | Decisão e entrega com vigilante autenticado, motivo e identidade obrigatórios (`desk-confirmations.e2e-spec.ts`) | Auditoria das consultas (US-03, #33). O administrador vê os detalhes privados (T-24) |
| T-10 Conversas ou registos em massa | Parcial | Limites por pessoa e por IP, no assistente e nas perdas abertas (`abuse-limits.e2e-spec.ts`, `chat-limiter.spec.ts`); mensagens até 1000 caracteres; os pedidos ao modelo desistem ao fim de 30 s e passa-se às regras | O teto diário de pedidos ao modelo é por pessoa, não para todo o serviço. No servidor da demo, cada resposta ocupou o CPU 16 a 30 s: várias contas ao mesmo tempo ainda chegam para o parar |
| T-11 Login simulado ou sessão roubada | Parcial | Sem a flag, o login simulado dá 404 (`auth.controller.spec.ts`); o servidor da demo pede uma credencial partilhada, verificada em cada deploy (#254); cookie `HttpOnly`, `Secure` e `SameSite`, só com HTTPS | A sessão não se revoga (T-21). O login simulado na demo é um risco aceite |
| T-12 Eventos forjados ou repetidos | Parcial | Broker só na máquina; um evento repetido não faz nada (`events.e2e-spec.ts`, `projection-store.e2e-spec.ts` do worker); um `MatchSuggested` inválido vai para a dead-letter queue (`suggestions.e2e-spec.ts`); contratos verificados no CI | A api e o worker usam a mesma credencial do broker, por isso cada um pode publicar os eventos do outro. O worker não valida os campos dos eventos que recebe |
| T-13 Dados pessoais em logs, filas, backups ou dashboard | Parcial | `personal-data.e2e-spec.ts` e `logging.e2e-spec.ts`; backups só legíveis pelo dono e apagados ao fim de 7 dias; métricas sem IDs nem texto | Se o modelo responder fora de JSON, o log do worker leva os primeiros caracteres da resposta, que podem repetir o que a pessoa escreveu (`chat.service.ts`). A dead-letter queue não tem prazo (T-27) |
| T-14 Catálogo de espaços inválido ou em baixo | Mitigada | Resposta validada, tempo limite de 2 s e cache (`spaces.client.spec.ts`, `spaces.service.spec.ts`, `spaces.e2e-spec.ts`) | — |
| T-15 Injeção de SQL ou dados malformados | Mitigada | Prisma; as poucas queries em SQL são parametrizadas; os campos desconhecidos dão 400 (`chat.e2e-spec.ts`, `personal-data.e2e-spec.ts`) | — |
| T-16 Segredos no repositório, imagens ou logs | Mitigada | O `.env` nunca entrou no histórico do git; containers sem root; os segredos do servidor só existem lá ([deploy](../sprint-b/11-deploy-no-servidor-de-demo.md#segredos)) | Não há deteção automática de segredos no CI |
| T-17 Dependência comprometida | Mitigada | O CI falha com vulnerabilidades altas ou críticas (`pnpm audit`); a 2027-01-01 não há nenhuma | Há 4 moderadas e 2 baixas por fechar. As ações e as imagens de base entram na T-26 |
| T-18 Phishing com emails falsos | Mitigada | O aviso diz que a plataforma nunca pede passwords nem pagamentos (`match-notice.spec.ts`) | Os emails da demo não saem do Mailpit. Com um fornecedor real, configurar SPF, DKIM e DMARC no domínio |
| T-19 Sondagem pelo assistente | Mitigada | O assistente nunca diz se há correspondência; o aviso só sai depois da validação e sem detalhes do objeto (`lost-items.e2e-spec.ts`, `match-notice.spec.ts`); no máximo 10 perdas abertas por pessoa (`abuse-limits.e2e-spec.ts`) | — |
| T-20 Vigilante vê perdas de outras pessoas | Parcial | A fila não mostra o dono nem o email (`suggestions.e2e-spec.ts`) | Auditoria das consultas (US-03, #33). Com o ID, o vigilante abre qualquer perda, mesmo sem sugestão ligada |

O PR #305, aprovado e ainda por integrar, acrescenta a auditoria (US-03). Quando entrar, a T-08, a T-09 e a T-20 têm de ser revistas.

### Ameaças novas

Do que foi construído nos Sprints B e C e não estava no modelo inicial.

| ID | Ameaça | Onde | Impacto | Prob. | Estado | Situação e o que falta |
|---|---|---|---|---|---|---|
| T-21 | **S** · Um token de sessão copiado continua a servir depois de «Sair», até 8 horas; com o `AUTH_SECRET` do `.env.example`, qualquer pessoa assina um token de vigilante | Login, api | Alto | Baixa | Aberta | O servidor tem um segredo próprio. Falta revogar a sessão e recusar um segredo fraco no arranque (#256) |
| T-22 | **T** · Clickjacking: outro site abre as páginas num iframe e leva a pessoa a carregar onde não quer | Proxy, web | Médio | Baixa | Mitigada | `frame-ancestors 'none'` e `X-Frame-Options`, verificado no smoke test de cada deploy (#255) |
| T-23 | **I** · A resposta 403 a um aviso de outra pessoa confirma que ele existe | api | Baixo | Baixa | Mitigada | Passa a dar 404, como se não existisse, com testes do serviço e da api (#257) |
| T-24 | **I** · O administrador lê os detalhes privados dos objetos (`GET /found-items/:id`), contra o que está nos [requisitos de acesso](#access-control-requirements) | api | Médio | Baixa | Aberta | O código e o `roles.e2e-spec.ts` deixam-no passar. A equipa tem de decidir: tirar o acesso ao administrador ou mudar o requisito |
| T-25 | **E** · A api liga-se à base de dados com o utilizador de administração: quem a comprometer chega a todos os schemas e pode alterar a futura auditoria | api → PostgreSQL | Alto | Baixa | Aberta | O worker já tem um utilizador limitado (EN-14). Falta um para a api, separado do das migrações, antes da US-03 |
| T-26 | **T** · Código malicioso chega ao servidor pelo pipeline: um push na `main` faz deploy, e o deploy manual aceita qualquer branch | GitHub Actions, servidor | Alto | Baixa | Parcial | Chave SSH só nos secrets, servidor verificado pela chave pública e PR com uma aprovação. Mas a aprovação é um acordo da equipa, porque o plano gratuito não protege a `main`; o utilizador `deploy` pode, na prática, administrar a máquina; as ações e as imagens de base estão fixadas por versão e não por hash |
| T-27 | **I** · Dados de casos antigos ficam sem prazo: perdas, objetos, eventos do outbox, projeção do worker e dead-letter queue | BD, broker | Médio | Média | Parcial | A [tarefa de retenção](#tarefa-de-retenção) anonimiza os casos fechados e trata os objetos por reclamar (`retention.e2e-spec.ts`). Continuam sem prazo o outbox, a projeção do worker e a dead-letter queue |
| T-28 | **I** · O dashboard operacional abre sem login e mostra o estado interno do serviço | Grafana, Prometheus | Baixo | Baixa | Mitigada | O Grafana e o Prometheus só escutam em `127.0.0.1` (`docker-compose.yml`), o Grafana é só de leitura e sem contas, e no servidor só se abre por túnel SSH |

### O que fica aberto

Proposta do que passa para as limitações conhecidas (EV-07, #77), se não for resolvido até à entrega:

| Limitação | Ameaças | Onde se resolve |
|---|---|---|
| Não há auditoria de quem viu detalhes privados ou decidiu | T-08, T-09, T-20 | US-03 (#33) |
| Sair não termina a sessão na api, que também aceita um segredo fraco | T-11, T-21 | #256 |
| O administrador vê os detalhes privados | T-09, T-24 | Decisão da equipa, sem issue |
| A api usa o utilizador de administração da base de dados | T-25 | Sem issue |
| A api e o worker partilham a credencial do broker, e o worker não valida os eventos | T-12 | Sem issue |
| O log do worker pode levar o início de uma resposta inválida do modelo | T-13 | Sem issue |
| O outbox, a projeção do worker e a dead-letter queue não têm prazo | T-13, T-27 | Sem issue; o resto ficou na US-25 (#55) |
| Uma pessoa sem perda registada não é bloqueada no balcão, e não há um teto de pedidos ao modelo para todo o serviço | T-01, T-10 | Sem issue; os limites estão na US-23 (#53) |
| A `main` não tem proteção técnica, e as ações e imagens não estão fixadas por hash | T-26 | Limite do plano do GitHub; sem issue |
| A resistência do modelo a prompt injection ainda não foi medida | T-06 | EV-02 (#72) |
| Login simulado no servidor da demo, atrás de uma credencial partilhada | T-11 | Risco aceite; troca pelo SSO no [ADR-007](../adr/ADR-007-autenticacao.md) |

## Data-minimization measures

- **Os registos de perda nunca são públicos.** Só o dono os vê (US-02, US-06); o vigilante só vê o registo ligado a uma sugestão: sem nome nem email ao validá-la (US-12, US-14) e completo quando a pessoa vem ao balcão (US-20).
- **Os membros nunca veem objetos encontrados** . Não há catálogo nem listagens; o aviso diz apenas que há uma possível correspondência e a que balcão a pessoa deve ir, com o código do caso. Vai além do portal de perdidos e achados do MAI, que mostra os objetos, mas esconde os dados do dono e mostra só a localização [R4].
- **Os detalhes privados do objeto encontrado nunca são mostrados a membros, nem pedidos pelo assistente, nem enviados ao LLM** (US-15). É o vigilante que os pergunta no balcão .
- **A conversa com o assistente não é guardada depois de criado o registo de perda**; fica só o registo estruturado .
- **Só o email institucional que vem do login.** Não pedimos telefone, morada, n.º de identificação nem assinatura; o regulamento de perdidos e achados da FCTUC recolhe estes dados em papel sem referir o RGPD [R5]. Na entrega, o vigilante confirma a identidade presencialmente e regista apenas que a confirmou e como, sem copiar o número do documento.
- **Os emails não têm detalhes do objeto encontrado**, só a descrição da perda numa linha (até 80 caracteres, como o próprio dono a escreveu), o balcão, o código do caso e um link para a aplicação (US-17, US-36).
- **Não há chat entre pessoas nem troca de contactos.** O assistente só recolhe a descrição; o vigilante faz a mediação (fora do âmbito no backlog).
- **Os agradecimentos são anónimos nos dois sentidos** (US-28). O histórico de contribuições é opt-in, visível só para o próprio e sem rankings públicos (US-29).
- **Os eventos levam IDs e campos públicos, sem identidade nem detalhes privados.** Os logs não guardam o conteúdo dos registos, só IDs e o correlation ID (EN-05).
- **Indicadores e dashboard só com valores agregados** (US-27, EN-10).
- **O dataset de avaliação da IA é sintético** (EV-01). As decisões do vigilante no balcão entram na avaliação sem identidade.
- **O assistente avisa para não escrever números de documentos ou de cartões, nem dados de saúde** .

## Retention considerations

- **Cada dado tem um prazo, um evento que o inicia e uma ação no fim:** apagar ou anonimizar.
- **Os prazos são parâmetros**, e não valores fixos no código. A [tarefa de retenção](#tarefa-de-retenção) aplica-os automaticamente (US-25). Por agora mudam-se por variável de ambiente; não há uma página para o administrador.
- **O objeto e os dados têm prazos diferentes.** O destino do objeto não reclamado (doação ou descarte) segue o prazo legal ou o regulamento aplicável; o regulamento da FCTUC serve de referência [R5]. Os dados do caso seguem a tabela abaixo.
- **A eliminação chega às cópias:** backups e dead-letter queue expiram por rotação. O texto enviado ao modelo não é guardado, porque o modelo é local (ADR-001).
- **O que é agregado mantém-se** (indicadores, avaliação da IA), porque não tem dados pessoais.

| Dado | Início do prazo | No fim do prazo |
|---|---|---|
| Conversa com o assistente | Criação do registo de perda | Não é guardada  |
| Registo de perda sem correspondência | Criação | Passa a "Expirado" e, depois do prazo dos casos fechados, os dados pessoais são anonimizados (US-25) |
| Registo de perda resolvido ou cancelado | Fecho do caso | Os dados pessoais são anonimizados (US-25) |
| Objeto encontrado não reclamado | Registo na portaria | Fica marcado para doação ou descarte (US-25); as fotos e os detalhes privados são apagados |
| Confirmação no balcão e registo da entrega | Entrega | Anonimizados, depois do tempo necessário para resolver disputas |
| Conta do utilizador | Pedido do próprio (US-04) | Apagada; os registos ligados a ela são anonimizados |
| Auditoria | Registo | Apagada. O prazo deve ser maior do que o dos casos, para permitir investigar abusos  |
| Logs, backups e dead-letter queue | Criação | Apagados por rotação |
| Texto enviado ao LLM | Pedido | Não é guardado: o modelo é local (ADR-001) |

### Tarefa de retenção

Corre na api ao arrancar e a cada 6 horas, porque o servidor da demo se desliga à noite (US-25). Pode repetir-se: o que já foi tratado não volta a ser.

| Prazo | Valor por omissão | O que acontece no fim | Variável |
|---|---|---|---|
| Objeto em custódia sem ser reclamado | 180 dias desde o registo | Fica para doação, ou para descarte se for uma chave ou um cartão, e perde os detalhes privados | `RETENTION_UNCLAIMED_ITEM_DAYS`, `RETENTION_DISCARD_CATEGORIES` |
| Espera pelo dono já avisado | 30 dias desde a validação | Até lá, o objeto não sai da custódia | `RETENTION_NOTICE_GRACE_DAYS` |
| Perda por resolver, sem objeto à espera no balcão | 180 dias desde o registo | Passa a «Expirado» | `RETENTION_OPEN_REPORT_DAYS` |
| Caso fechado | 90 dias desde a última alteração | É anonimizado | `RETENTION_CLOSED_CASE_DAYS` |

Os valores são uma proposta da equipa: 180 dias aproximam-se do «até ao fim do semestre» do Bloco B (C1). Com `0`, o prazo fica desligado, e um valor inválido impede a api de arrancar. `RETENTION_INTERVAL_HOURS` muda de quanto em quanto tempo a tarefa corre.

**O que a anonimização tira e o que fica:**

| Dado | Sai | Fica |
|---|---|---|
| Registo de perda | Dono, descrição, detalhes, locais escritos à mão, código do caso | Estado, datas e códigos de espaço (`B201`) |
| Objeto encontrado | Descrição, local, detalhes privados, quem o entregou | Categoria, estado, datas, código de custódia |
| Sugestão | Explicação, motivo da rejeição, código do caso | Pontuação, origem e estado |
| Aviso ao dono | Tudo: é apagado | — |
| Confirmação no balcão | Motivo da rejeição, código do caso | Decisão, datas e o vigilante que decidiu |

**O que ainda não cobre:**

- **A cópia do worker e os eventos do outbox.** Guardam a descrição do objeto e da perda, já sem emails, telefones nem IBAN e sem o ID do dono, mas não têm prazo.
- **O vigilante que decidiu** fica na confirmação, até a auditoria existir (US-03).
- **Um objeto «Em confirmação» que não chegou a ser entregue** não tem prazo.
- **Cartão de Cidadão.** Tem de ser encaminhado de imediato pelo vigilante; a tarefa não o distingue dos outros cartões.

**Baixar um prazo apaga dados na passagem seguinte**, e só um [backup](../sprint-b/12-backup-e-reposicao-da-bd.md) os recupera.




