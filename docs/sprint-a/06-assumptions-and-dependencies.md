# Pressupostos, riscos e dependências

**Estado:** Concluído · **Responsável:** Lourenço Mendes · **Última revisão:** 2026-12-28

## Pressupostos

> Ordenar do mais arriscado para o menos arriscado.

| # | Pressuposto | Risco se estiver errado | Como validar | Estado |
|---|---|---|---|---|
| A1 | Quem guarda os objetos (funcionários do Bloco B, vigilantes) aceita registá-los numa ferramenta digital | O produto fica sem objetos encontrados e a correspondência não funciona. Hoje não há qualquer registo ([C1](../research/entrevista-c1-bloco-b.md), pergunta 1) | Mostrar um protótipo do registo à funcionária do Bloco B e medir quanto tempo demora a registar um objeto | Por validar. Não foi perguntado na chamada C1 e, a 2026-12-28, a equipa decidiu não fazer a 2.ª chamada aos balcões (RS-01, #109). Fica como limitação do projeto e é a primeira coisa a validar antes de um piloto |
| A2 | Os estudantes perdem objetos com frequência suficiente e voltam várias vezes ao balcão | O problema é pequeno demais para justificar o produto | [Inquérito](../research/README.md#inquéritos), perguntas 1, 4 e 5 | Validado em parte: 46% já perderam algo e 53% desses não o recuperaram, mas nenhum dos 13 que responderam à pergunta 4 foi ao balcão mais de uma vez. O problema é a recuperação, não as idas repetidas |
| A3 | Os estudantes preferem registar a perda online e ser avisados do que ir ao balcão perguntar | Não há registos de perda para comparar com os objetos encontrados | Inquérito, pergunta 7; adesão ao protótipo no Sprint C | Indício positivo: 83% dão importância 4 ou 5 ao aviso; a adesão real fica por validar no Sprint C |
| A4 | Quem encontra um objeto entrega-o num ponto de recolha | Os objetos nunca chegam ao sistema | Inquérito, pergunta 6 | Validado em parte: dos 29 que encontraram um objeto, 12 entregaram num balcão, mas 12 publicaram em grupos e 3 deixaram-no onde estava |
| A5 | A IA consegue sugerir correspondências úteis a partir de descrições curtas | A sugestão não ajuda a equipa do balcão e a correspondência por regras chega | Avaliação da IA contra a baseline por regras (EV-01, EV-02) | Por validar (só há um teste informal no [ADR-001](../adr/)) |
| A6 | Perguntas sobre o objeto chegam para confirmar quem é o dono | Entregas à pessoa errada | Já é o que fazem no Bloco B ([C1](../research/entrevista-c1-bloco-b.md), pergunta 3); confirmar se houve casos de reclamações falsas | Parcialmente validado |
| A7 | O ISEP autoriza o tratamento dos dados pessoais e o uso pelos funcionários | O produto não pode ser usado em produção | Contactar a direção e o encarregado de proteção de dados do P.Porto | Por validar |

## Riscos

| # | Risco | Tipo | Probabilidade | Impacto | Mitigação |
|---|---|---|---|---|---|
| R1 | Os funcionários não adotam a ferramenta, porque acumulam outras tarefas | Produto | Alta | Alto | Registo mínimo (categoria, local e foto); a adoção fica por validar com os balcões (A1); pesquisa e ligação manual sempre disponíveis |
| R2 | Poucos estudantes registam perdas e a correspondência fica sem dados | Produto | Média | Alto | Divulgação pela associação de estudantes; registo rápido; aviso ao dono depois de o vigilante validar a sugestão (US-14, US-17) |
| R3 | Os objetos estão guardados em vários sítios (Bloco B, Bloco H…), o que complica a custódia e a entrega | Produto | Alta | Médio | Registar o local de custódia de cada objeto no registo do objeto encontrado (US-08) |
| R4 | O modelo de linguagem local é lento ou impreciso sem GPU | Técnico | Média | Médio | Correspondência por regras como baseline e fallback (US-13); medir a latência (EV-06) |
| R5 | Dados pessoais chegam ao modelo de linguagem, ou há prompt injection | Técnico | Média | Alto | Medidas T-05 e T-06 da [avaliação de segurança](12-security-and-privacy.md) |
| R6 | A research tem uma amostra pequena e não chega aos funcionários de todos os locais | Projeto | Alta | Médio | Limitações documentadas em [research](../research/README.md#limitações); testes de usabilidade com membros da comunidade no Sprint C (EV-03). Os balcões não voltam a ser ouvidos neste projeto (RS-01, #109) |
| R7 | Dependências entre fatias e conflitos nos documentos partilhados atrasam o sprint | Projeto | Média | Médio | Contratos publicados no 1.º dia do sprint ([10-next-sprint-scope.md](10-next-sprint-scope.md)); PRs pequenos |

## Dependências

| # | Dependência | Tipo | Impacto se faltar | Mitigação |
|---|---|---|---|---|
| D1 | Funcionários do ISEP disponíveis para validar e testar o protótipo | Pessoas | Não se valida a adoção (A1), o maior risco do produto | Não se concretizou: a A1 fica por validar. No teste de usabilidade (EV-03), as tarefas do vigilante são feitas por alguém da comunidade |
| D2 | Decisão sobre o modelo de linguagem | Interna | Os custos e a avaliação de segurança ficam por fechar | Decidido: modelo local ([ADR-001](../adr/ADR-001-modelo-de-linguagem-local.md)); custos em [07](07-operating-costs.md) |
| D3 | Decisão sobre o alojamento | Interna | Os custos de operação e o deploy ficam por fechar | Decidido: um servidor único com containers ([ADR-008](../adr/ADR-008-deployment-e-ci-cd.md)); custos em [07](07-operating-costs.md) |
| D4 | Fornecedor de email | Externa | Os donos não recebem avisos | Centro de notificações na aplicação (US-18) |
| D5 | Catálogo de espaços do ISEP (US-30) | Externa | O local de perda é texto livre | Simulador com a lista de edifícios e salas |
| D6 | Respostas ao inquérito | Pessoas | A2 a A4 ficam por validar | Resolvido: 41 respostas (I1); limitações da amostra em [research](../research/README.md#limitações) |
