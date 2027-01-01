# Investigação

**Estado:** Em curso · **Responsável:** Leonardo Gomes (concorrência, chamada C1), Lourenço Mendes (inquérito, relatos) · **Última revisão:** 2026-11-01

> Não registar evidência inventada. Respostas simuladas, se usadas, ficam identificadas como tal e separadas de evidência real.

**Códigos usados neste documento:**

| Código | Significado |
|---|---|
| [1]–[53] | [Fontes da análise de concorrência](analise-concorrencia.md#fontes), onde também está a tabela completa |
| C1 | [Chamada com o Bloco B (2026-10-30)](entrevista-c1-bloco-b.md) |
| R1, R2 | Relatos informais, na [tabela de entrevistas](#entrevistas) |
| I1 | [Inquérito aos estudantes do ISEP](#inquéritos) (41 respostas) |
| O1 | Observação pessoal do Leonardo em canais públicos de alunos, sem data registada e sem recolha sistemática |
| E1–E11 | [Evidência do problema](../sprint-a/01-product-vision.md#evidência-do-problema) |
| [Hipótese] | Ainda não verificado |

## Resumo

- **No ISEP, o processo é só presencial:** os objetos ficam em vários locais, sem registo e sem nada online [C1].
- **Registo com IA e matching já existem** noutros produtos, por isso não nos distinguem [17][25][44].
- **A verificação de quem reclama é o ponto fraco do mercado,** e as instituições portuguesas analisadas só têm formulários, listas ou fóruns [5][30][31][32].
- **A oportunidade é um registo único, adaptado ao ISEP,** com verificação obrigatória e registada, e com regras portuguesas no fluxo.
- **O maior risco continua por validar:** não sabemos se quem recebe os objetos aceita registá-los numa ferramenta.

## Processo atual do ISEP

Segundo uma funcionária responsável pelos perdidos e achados do Bloco B [C1]:

| Tema | O que acontece hoje |
|---|---|
| Registo | Os objetos são guardados, sem registo |
| Procura | Só presencial; não existe nada online |
| Locais | Vários, como os Blocos B e H |
| Verificação | Perguntas ao possível dono sobre referências do objeto |
| Prazo e destino | Até ao fim do semestre; depois, seguem para o gabinete de manutenção |
| Objetos mais comuns | Cartões, periféricos, carregadores e guarda-chuvas |
| Volume e devoluções | Não há números, porque não há registo |

O caderno de encargos de 2020 atribui à empresa de segurança o cumprimento das determinações do ISEP sobre perdidos e achados e prevê um vigilante 24 h na Portaria H [1]. Falta confirmar como isto se articula com o que se passa em cada local.

## Alternativas

| Alternativa | Tipo | O que faz | Verificação de posse | Preço |
|---|---|---|---|---|
| Processo atual do ISEP | Não digital | Guarda e devolve presencialmente [C1] | Perguntas sobre o objeto [C1] | Sem custo próprio identificado |
| Grupos de alunos | Indireto | Publicações de "perdi/encontrei" em canais públicos [O1] | Perguntas informais sobre o objeto [O1] | Grátis |
| Portal do MAI | Indireto, público | Pesquisa dos objetos entregues à PSP/GNR; estruturas como a do ISEP ficam de fora [4][39] | Prova de propriedade obrigatória [3][39] | Serviço público |
| FCTUC | Não digital | Formulário com assinatura e página web [5] | Prova não definida [5] | Processo interno |
| FEUP | Lista web | Registo no InfoDesk e lista pesquisável, sem fotos nem notificações [30][31] | Não analisada; recolhe identificação e assinatura [30] | Processo interno |
| FPCEUP | Não digital | Portaria, secretaria e fórum no Sigarra [32] | Não analisada; recolhe identificação e assinatura [32] | Processo interno |
| Pixit (ex-Crowdfind) | Direto | Catálogo com fotos e descrição gerada por IA [17] | Pelo staff [8]; campos ocultos, segundo uma review [41] | Desde 35 USD/utilizador/mês; plano grátis de 3 meses [18] |
| NotLost | Direto | IA a partir da foto, matching e vários locais; usado em Leeds e Exeter [25][26][27] | Em Exeter, descrição e identificação com fotografia [27] | Não publicado [25] |
| FoundFastApp | Direto | IA a partir da foto, matching e alertas [44] | Perguntas, identificação e QR [46] | 5 000 USD/ano por localização [45] |
| Chargerback | Direto | Registo, declaração de perda, matching e envio por correio [11] | Não descrita [11][20] | Grátis para a organização; o dono paga taxa e envio [11][13] |
| ReclaimHub | Direto | Registo, self-service e auto-matching [14][21][48] | Não descrita | Desde 15 USD/mês, com faturação anual [21] |
| iLost | Direto | Registo, pesquisa e envio [22] | Prova exigida, sem método descrito (2015) [15] | Não publicado [22] |
| Troov | Indireto | Declaração de perda, matching, levantamento ou envio [28] | Pergunta de segurança validada por quem guarda [28] | Não publicado [28] |
| iFound | Indireto | Anúncios entre particulares, chat e mapa [24] | Não descrita [24] | Grátis; 0,99 € por anúncio sem prazo [24] |
| Localizadores | Prevenção | Etiqueta colocada no objeto antes da perda [33][34] | Não se aplica | AirTag a 35 € [33] |

## Pontos fortes e fracos

| Alternativa | Pontos fortes | Pontos fracos |
|---|---|---|
| Processo atual do ISEP | Presencial e já com verificação de posse [C1] | Sem registo nem números; procura só presencial, com objetos em vários locais [C1] |
| Grupos de alunos | Grátis e já usados [O1]; [Hipótese] rápidos | [Hipótese] Dispersos e sem registo; fotos e dados expostos; publicações falsas documentadas noutros contextos [2] |
| Portal do MAI | Nacional, grátis e com prazos claros [39] | Só abrange objetos entregues à PSP/GNR, deixando de fora estruturas como a do ISEP [4][39]; não publica estatísticas [39] |
| FCTUC | Processo formal, com prazos e destino definidos [5] | Registo em formulário; prova de propriedade não definida [5] |
| FEUP | Mesmo polo do ISEP; regulamento de 2023 e lista atualizada e pesquisável [30][31] | Sem fotos, reclamação online nem notificações; contacto presencial em horário limitado [31] |
| FPCEUP | Fluxo parecido com o do ISEP: o objeto é entregue ao segurança [32] | O objeto passa por duas custódias [32]; [Hipótese] fórum de texto livre, sem fotos nem matching |
| Pixit (ex-Crowdfind) | Usado em universidades dos EUA [7][8]; descrição gerada por IA a partir da foto [17] | Página de preços contraditória [18]; sem presença em Portugal nas fontes consultadas |
| NotLost | Único fornecedor europeu encontrado com universidades como clientes [26][27]; gere vários locais [25] | Sem preços públicos; RGPD e alojamento dos dados não detalhados na página inicial [25] |
| FoundFastApp | Registo em lote a partir de uma só foto [44]; preço publicado [45] | Foco nos EUA [46]; 0 reviews [9][10] |
| Chargerback | Configuração em menos de 10 minutos, segundo o fornecedor [11]; relatórios exportáveis, segundo uma review [12] | Pensado para envio por correio [11][47]; [Hipótese] pouco adequado ao levantamento presencial |
| ReclaimHub | Trial de 30 dias sem cartão [21]; fácil de usar, segundo uma review de 2018 [14] | Só 2 reviews, ambas de 2018, com pedidos de melhorias básicas [14] |
| iLost | Base de dados partilhada entre organizações (2015) [15]; selos RGPD e ISO 27001 [22] | Sem universidades entre os setores [22] |
| Troov | Verificação de posse estruturada [28] | Sem casos universitários na página inicial [28] |
| iFound | Grátis [24]; 4,9/5 com 74 avaliações na App Store PT [24] | Sem ligação a instituições descrita; só em inglês [24] |
| Localizadores | Encontram o próprio objeto, sem depender de quem o achou [33]; AirTag a 35 € [33] | A etiqueta tem de estar no objeto antes da perda; cada marca depende do seu ecossistema [33][34]; [Hipótese] não cobre muitos objetos frequentes num campus [36] |

**O padrão:** nas fontes consultadas, os produtos digitais são fortes a registar objetos e a sugerir correspondências, mas pouco claros na verificação e pouco adaptados a Portugal. As instituições portuguesas têm regras e prazos definidos, mas pouco apoio digital. Os utilizadores-alvo e o modelo de negócio de cada alternativa estão na [tabela completa](analise-concorrencia.md#alternativas).

## Oportunidade de diferenciação

**Já não nos distingue**

- Registo com IA e matching: são o mínimo esperado [17][20][25][44].
- Gerir vários locais: o NotLost também o faz [25].

**Pode distinguir-nos**

- **Verificação obrigatória e registada.** Os membros nunca veem os objetos encontrados: recebem um aviso sem detalhes, e a posse é confirmada no balcão com perguntas sobre detalhes privados. O Bloco B já faz perguntas [C1], por isso o produto apoia essa prática em vez de a substituir.
- **Declaração de perda e notificações.** Nenhuma das instituições portuguesas analisadas tem estas funcionalidades [5][30][31][32].
- **Adaptação ao ISEP.** Um registo único com o local de cada objeto responde ao processo atual [C1]. Os concorrentes servem outros setores ou universidades fora de Portugal [22][25][28][44].
- **Regras portuguesas no fluxo.** Prazos configuráveis, aviso RGPD e um tratamento próprio para o Cartão de Cidadão, que não pode ser reproduzido sem consentimento do titular e tem de ser encaminhado de imediato [53].

Os localizadores não substituem o serviço: só ajudam se a etiqueta já estiver no objeto, e muitos objetos frequentes num campus raramente a têm [33][36] [Hipótese]. A evidência completa está na [análise de concorrência](analise-concorrencia.md#diferenciação-evidência).

## Em aberto

- **Adoção:** quem recebe os objetos usaria uma ferramenta digital?
- **Processo do ISEP:** houve reclamações falsas? O que é feito aos Cartões de Cidadão (a lei exige que sejam enviados de imediato [53])? Os outros locais funcionam como o Bloco B? Quem responde pelo processo entre o ISEP e a empresa de segurança, e o contrato de 2020 [1] ainda está em vigor?
- **Grupos de alunos:** observar como são usados nos grupos do ISEP.
- **Portal do MAI:** confirmar nas FAQ e na página de resultados que dados ficam ocultos e se ainda existe o pedido de notificação [3][39].
- **Find Hub:** encontrar a lista oficial de países da Google; até lá, a cobertura em Portugal fica [Hipótese] [49].

## Limitações

- O processo do ISEP não foi observado: vem de uma única chamada com uma pessoa do Bloco B, que pode não representar os outros locais. Não se falou com um vigilante da Portaria H.
- O que se diz sobre os grupos de alunos vem de observação pessoal (O1), sem recolha sistemática: mostra que estas práticas existem, não com que frequência acontecem.
- Nenhum concorrente foi testado. A informação vem sobretudo dos próprios fornecedores, de reviews (poucas) e de artigos, alguns antigos.
- Não há dados públicos de volumes ou taxas de devolução em instituições portuguesas.
- O inquérito (I1) usa uma amostra de conveniência (41 respostas, divulgado pela rede de contactos da equipa), sem controlo de resposta única. As respostas sobre perdas passadas dependem da memória, a pergunta 4 ficou sem resposta em 6 dos 19 casos, e as perguntas 7 e 8 medem intenção, não comportamento real.

As notas sobre a verificação de cada fonte estão na [análise de concorrência](analise-concorrencia.md#notas-de-verificação).

## Decisões de produto resultantes

| Decisão | Baseada em | Onde ficou refletida |
|---|---|---|
| Medir o sucesso pela taxa de recuperação dos objetos, e não pelo número de idas ao balcão | I1: 53% de quem perdeu não recuperou o objeto, e nenhum dos 13 que responderam à pergunta 4 foi ao balcão mais de uma vez | Proposta para as métricas de [01-product-vision.md](../sprint-a/01-product-vision.md) |
| O registo de perda aceita um intervalo de tempo e um local aproximado | I1: 10 de 19 só deram pela falta no dia seguinte ou mais tarde; R1 | Proposta para o registo de perda no [backlog](../sprint-a/09-product-backlog.md) |
| Divulgar onde entregar um objeto encontrado (US-32) nos grupos onde já se publicam objetos. A US-09 não muda, porque o objeto só entra na correspondência quando chega ao balcão | I1: 12 de 29 publicaram em grupos em vez de entregar | [Backlog](../sprint-a/09-product-backlog.md) (base em evidência) |
| Manter o aviso ao dono no MVP | I1: 83% dão importância 4 ou 5 ao aviso | US-17, já no MVP |
| A IA só sugere, a decisão final é sempre humana e há sempre uma alternativa sem IA | I1: 76% aceitam a sugestão automática com confirmação humana, mas 15% rejeitam-na | [11-responsible-ai.md](../sprint-a/11-responsible-ai.md) (baseline e fallback) |
| Priorizar chaves, roupa, garrafas, guarda-chuvas e carregadores nas categorias e no dataset de avaliação | I1, pergunta 2; C1 | Dataset de avaliação (EV-01) |

## Plano

| Método | Com quem | Pressupostos que valida | Estado |
|---|---|---|---|
| Pesquisa de alternativas (sites, lojas de apps, legislação, regulamentos) | Fontes públicas | Existem alternativas que resolvem o problema para a comunidade do ISEP? | Feito (1.ª ronda a 2026-10-27, 2.ª ronda e verificação de fontes a 2026-10-29) |
| Observação de grupos de alunos | Grupos do ISEP/P.Porto onde a equipa está | A comunidade usa canais informais para objetos perdidos? Há verificação de quem reclama? | Adiado para o Sprint B, por falta de tempo no Sprint A; por agora, só existe a observação pessoal O1 |
| Chamada telefónica com a portaria/segurança (a deslocação ao ISEP não foi possível) | Funcionária responsável pelos perdidos e achados do Bloco B | Como funciona hoje o processo no ISEP? | Feito (2026-10-30): ver C1. A 2.ª chamada, para validar a adoção (A1), não se faz neste projeto (RS-01, #109, decidido a 2026-12-28) |
| Inquérito online anónimo ([detalhe](inquerito-estudantes.md)) | Estudantes do ISEP | Perdem-se objetos com frequência; vai-se várias vezes à portaria; os estudantes aceitam avisos e sugestões automáticas com decisão humana | Feito (2026-10-30 a 2026-11-01): ver I1 |
| Relatos informais | 2 estudantes do ISEP | Os objetos chegam com atraso; ir perguntar várias vezes é o principal custo de quem perde | Feito: ver R1 e R2 |

## Entrevistas

| ID | Perfil | Data | Real ou simulada | Notas |
|---|---|---|---|---|
| [C1](entrevista-c1-bloco-b.md) | Funcionária responsável pelos perdidos e achados do Bloco B (chamada telefónica) | 2026-10-30 | Real | Sem registo dos objetos; procura só presencial; verificação com perguntas sobre o objeto; guarda até ao fim do semestre; vários locais |
| R1 | Estudante do ISEP (membro da equipa) | 2026-10-30 (relato de memória) | Real, relato informal | Perdeu uma camisola numa sala de aula, de manhã, e só deu pela falta em casa, ao fim do dia. No dia seguinte procurou na sala e perguntou na portaria, sem sucesso. Não recuperou a camisola. Corresponde a E5 em [01-product-vision.md](../sprint-a/01-product-vision.md#evidência-do-problema) |
| R2 | Estudante do ISEP (colega de um membro da equipa) | 2026-10-30 (relato de memória, contado à equipa) | Real, relato informal | Perdeu um carregador numa sala de estudo e deu pela falta em cerca de duas horas. Foi à portaria, que não tinha nada, e voltou lá cerca de uma vez por dia durante uma semana. O carregador só apareceu na portaria ao fim dessa semana. Corresponde a E6 em [01-product-vision.md](../sprint-a/01-product-vision.md#evidência-do-problema) |

R1 e R2 são relatos informais, contados de memória. Servem só para formular hipóteses e não para medir a frequência de ocorrências.

## Inquéritos

Inquérito anónimo a estudantes do ISEP (I1), de 2026-10-30 a 2026-11-01, com **41 respostas**. Perguntas e decisões de desenho em [inquerito-estudantes.md](inquerito-estudantes.md). Nas perguntas 2 a 5, a base são os 19 que já perderam algum objeto.

| Pergunta | Resultado |
|---|---|
| 1. Já perdeste algum objeto no ISEP? | 19 de 41 (46%) |
| 2. Que objeto? | Chaves 5, roupa 4, garrafa 4, guarda-chuva 2, carregador ou cabo 2, telemóvel 1, auscultadores 1 |
| 3. Quando deste pela falta? | Menos de 1 hora 2, no mesmo dia 7, no dia seguinte 4, mais tarde 6 |
| 4. Quantas vezes foste perguntar ou voltaste ao local? | 0 vezes: 5; 1 vez: 8; 2 ou mais: 0; sem resposta: 6 |
| 5. Recuperaste o objeto? | Não: 10 (53%); sim, dias depois: 6; sim, no mesmo dia: 3 |
| 6. Já encontraste um objeto? O que fizeste? | Nunca encontrei: 12. Dos 29 que encontraram: entregaram na portaria, secretaria ou segurança 12; publicaram em grupos 12; deixaram onde estava 3; entregaram à associação de estudantes 1; publicaram e entregaram 1 |
| 7. Importância de ser avisado (1 a 5) | Média 4,3; 34 de 41 (83%) deram 4 ou 5; 3 deram 1 ou 2 |
| 8. Aceitarias sugestões automáticas com confirmação por um funcionário? (1 a 5) | Média 4,2; 31 de 41 (76%) deram 4 ou 5; 6 (15%) deram 1 ou 2 |

**O que aprendemos:**

- **O principal problema é não recuperar o objeto,** e não ir várias vezes ao balcão: 53% de quem perdeu não o recuperou, e nenhum dos 13 que responderam à pergunta 4 voltou ao balcão mais de uma vez. O relato R2 (uma ida por dia durante uma semana) é uma exceção.
- **Dá-se pela falta tarde:** 10 de 19 só no dia seguinte ou depois, como no relato R1. Muitas vezes, quem perdeu não sabe ao certo onde nem quando.
- **Quem encontra divide-se:** tantos entregam num balcão como publicam em grupos, onde não há registo nem verificação.
- **Os avisos são muito valorizados,** e a IA é aceite desde que a decisão final seja humana, mas uma minoria rejeita-a.
