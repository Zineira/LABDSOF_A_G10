# Roadmap do produto

**Estado:** Rascunho · **Responsável:** Henrique Dias (Product Owner) · **Última revisão:** 2027-01-01

O que fazer depois do MVP, por que ordem e porquê (EV-13, #158). A ordem é uma proposta do Product Owner. Não há datas, porque o projeto académico acaba a 2027-01-03 e não está decidido quem continua o produto: cada passo diz o que tem de ser verdade para passar ao seguinte.

## Resumo

| # | Passo | O que a comunidade ganha | De onde vem |
|---:|---|---|---|
| 1 | [Ouvir quem guarda os objetos](#1-ouvir-quem-guarda-os-objetos) | Saber se o serviço pode funcionar, antes de gastar mais | Limitação: adoção por validar (A1, #109) |
| 2 | [Piloto num só balcão](#2-piloto-num-só-balcão) | Os primeiros objetos devolvidos com o produto | Limitações: login simulado, emails que não saem, segurança em aberto |
| 3 | [Mais objetos entregues no balcão](#3-mais-objetos-entregues-no-balcão) | Mais objetos que podem voltar ao dono | Inquérito I1; US-09, US-28 |
| 4 | [Sugestões em que o vigilante confia](#4-sugestões-em-que-o-vigilante-confia) | Menos idas ao balcão em vão e menos tempo perdido a rejeitar | Avaliação da IA (EV-02) |
| 5 | [Assistente para todos](#5-assistente-para-todos) | Registar a perda em inglês e sem esperar | Avaliação da IA (EV-02); #223 |
| 6 | [Todos os balcões do ISEP](#6-todos-os-balcões-do-isep) | Um só registo para o campus | Chamada C1; US-10, US-27 |
| 7 | [Outras faculdades](#7-outras-faculdades) | O mesmo serviço noutras comunidades | Visão do produto |

## Como foi ordenado

A métrica principal é a M1: quantas pessoas recuperam o que perderam, hoje 9 de 19 no [inquérito](../research/README.md#inquéritos). A ordem segue três perguntas:

1. **Sem isto, algum objeto volta ao dono?** Se ninguém registar os objetos no balcão, o resto não serve. Por isso a adoção e o piloto vêm primeiro.
2. **Quantos objetos se perdem neste ponto?** Dos 29 estudantes que encontraram um objeto, 15 publicaram-no em grupos ou deixaram-no onde estava, sem o entregar. Já a correspondência encontra 96 dos 100 pares do dataset sintético. Trazer objetos ao balcão deve, por isso, valer mais do que melhorar a IA.
3. **Quanto custa esperar?** O que é barato e estraga a confiança do vigilante entra logo no piloto, mesmo que o resto do passo fique para depois.

O inquérito é uma amostra de conveniência com 41 respostas e o dataset é sintético. Chegam para ordenar, não para prever resultados.

## Os passos

### 1. Ouvir quem guarda os objetos

**Porquê:** é o maior risco do produto. Hoje o Bloco B não regista nada ([C1](../research/entrevista-c1-bloco-b.md)), e registar é trabalho novo. A segunda chamada aos balcões não se fez (#109), por isso ninguém que guarde objetos viu o produto.

**O que fazer:** mostrar o registo de um objeto no Bloco B e na Portaria H e cronometrá-lo; perguntar por reclamações falsas e pelo que fazem aos Cartões de Cidadão; encontrar no ISEP quem responda pelo serviço.

**Passa ao seguinte quando:** um balcão aceita experimentar e registar um objeto demora até 1 minuto (M4). Se ninguém aceitar, o roadmap para aqui e repensa-se o registo.

### 2. Piloto num só balcão

**Porquê:** só o uso real diz se mais objetos voltam ao dono. O que está em produção é uma demo e não pode receber dados de pessoas reais.

| O que falta | Ligação |
|---|---|
| Autorização do ISEP e do encarregado de proteção de dados | Pressuposto A7 |
| Login com a conta do ISEP, no lugar do simulado | Limitação; [ADR-007](../adr/ADR-007-autenticacao.md) |
| Um fornecedor de email, para o aviso sair da aplicação | Limitação; dependência D4 |
| «Sair» invalidar a sessão, e a api recusar um segredo fraco | Dívida técnica; #256 |
| A api deixar de usar o administrador da base de dados, e backups cifrados fora do servidor | [Dívida técnica e ameaças em aberto](limitacoes-e-divida-tecnica.md) |
| Cada pessoa ver e apagar os seus dados | US-04, #34 |
| Prazo para apagar as cópias dos registos no worker e no outbox | [Segurança e privacidade](../sprint-a/12-security-and-privacy.md) |
| Encaminhar logo os Cartões de Cidadão, que hoje são tratados como qualquer cartão | [Segurança e privacidade](../sprint-a/12-security-and-privacy.md) |
| Um limiar para a IA e outro para as regras, e deixar de mostrar «100%» ao vigilante | [EV-02](avaliacao-da-ia.md#limiar); #224 |

Três melhorias pequenas ajudam o vigilante no piloto, mas não o bloqueiam: saber que as sugestões ainda estão a ser calculadas (#227), ver que o dono já foi avisado (#230) e entrar diretamente na portaria (#232).

**Passa ao seguinte quando:** houver 4 semanas de uso, com a M1 e a M2 medidas e um alvo definido para cada uma, como pede a [visão](../sprint-a/01-product-vision.md#métricas-de-sucesso).

### 3. Mais objetos entregues no balcão

**Porquê:** um objeto publicado num grupo nunca chega à correspondência. O produto já diz onde entregar (US-32), mas não dá a quem encontra uma razão para o fazer.

**O que fazer:** divulgar a página dos locais de entrega nos grupos onde hoje se publicam objetos; deixar comunicar um objeto encontrado antes de o entregar (US-09, #39); agradecer a quem o entregou (US-28, #58) e mostrar-lhe quantos ajudou a devolver (US-29, #59).

**Está a resultar se:** a M2 subir dos 45% do inquérito.

### 4. Sugestões em que o vigilante confia

**Porquê:** com o limiar atual, duas em cada três sugestões da IA são falsas, e com muitos candidatos ao mesmo tempo a IA não responde a tempo ([EV-02](avaliacao-da-ia.md)). Fica depois do passo 3 porque o limiar, já no piloto, resolve boa parte, e porque as decisões do vigilante no piloto são os primeiros dados reais para afinar o resto.

**O que fazer, por ordem:**

1. Pontuar um par de cada vez, a começar pelos mais prováveis. Num evento com 12 candidatos, a IA só respondeu a 58%.
2. Escolher no catálogo o local onde o objeto foi encontrado (#225). Com texto livre, «sala 201» não é reconhecida como «B201».
3. Pedir mais detalhes ao dono quando a descrição é vaga (US-33, #100).
4. Aceitar pares com categorias diferentes: são os 4 em 100 que se perdem antes de chegar à IA.
5. Correr a avaliação no CI (EV-11, #156), para uma mudança no prompt não piorar isto sem se notar.

**Está a resultar se:** a precisão ficar acima de 70% com as sugestões reais, sem baixar o recall.

### 5. Assistente para todos

**Porquê:** em inglês, o assistente acerta 8 de 16 campos, contra 16 de 16 em português informal ([EV-02](avaliacao-da-ia.md#assistente)). Trata pior os estudantes em mobilidade. Responde em 7,3 s (p95) num portátil, acima dos 5 s pedidos, e às vezes repete perguntas (#223). Não vem antes porque o formulário faz o mesmo registo sem IA.

**O que fazer:** corrigir a extração em inglês e traduzir a interface; medir a latência no servidor e decidir entre um servidor maior e um modelo mais leve ([custos](../sprint-a/07-operating-costs.md#como-escala)).

**Está a resultar se:** a extração em inglês chegar aos 90% e o p95 aos 5 s.

**Por confirmar:** os testes de usabilidade (EV-03, #73) ainda não têm resultados. Se as pessoas preferirem o formulário, este passo encolhe: melhora-se o formulário e deixa-se de investir no assistente.

### 6. Todos os balcões do ISEP

**Porquê:** os objetos estão espalhados por vários locais, como os Blocos B e H (C1), e quem perdeu não sabe a qual ir. Só compensa depois de um balcão mostrar que resulta.

**O que fazer:** mudar o local onde o objeto está guardado (US-10, #40); mostrar ao ISEP a taxa de devolução e o tempo até devolver (US-27, #57), que é o que justifica continuar a pagar o serviço; ligar ao catálogo de espaços real, no lugar do simulador ([ADR-006](../adr/ADR-006-integracao-externa.md)); avisar de registos duplicados (US-16, #46) e incompletos (US-34, #101).

**Passa ao seguinte quando:** os balcões do ISEP usarem o mesmo registo e a M1 tiver subido.

### 7. Outras faculdades

**Porquê:** a FEUP, a FPCEUP e a FCTUC têm regras próprias para perdidos e achados, mas sem registo de perda online nem avisos ([visão](../sprint-a/01-product-vision.md#alternativas-e-diferenciação)). É o passo mais incerto: nenhuma foi ouvida, e cada uma tem o seu processo.

**O que fazer:** falar com uma faculdade do P.Porto antes de escrever código; depois, separar os dados por instituição.

## O que fica de fora

| Fora | Porquê | Voltamos a pensar se |
|---|---|---|
| Catálogo de objetos encontrados e reclamação online | Ajudam bots e reclamações falsas ([FB-01](../feedback/investor-feedback.md), [ADR-009](../adr/ADR-009-sem-catalogo-e-confirmacao-no-balcao.md)) | Não: é a base do produto |
| Entrega decidida pela IA, ou aviso ao dono sem validação | A IA erra, e um aviso errado traz alguém ao balcão em vão | Não |
| Chat entre quem perdeu e quem encontrou | Expõe identidades e abre espaço a abuso | Não: o vigilante faz a mediação |
| Recompensas em dinheiro, pontos e rankings | Podem ser manipulados e não têm ligação clara a mais devoluções | Não |
| Comparar fotos com IA | É caro e incerto, e quem perdeu raramente terá uma foto [Hipótese] | O piloto mostrar pares perdidos por descrições fracas |
| Extrair atributos da descrição (US-11, #41) | A correspondência já compara as descrições diretamente, e perde só 4 pares em 100, por outra razão | O piloto mostrar que o vigilante precisa de filtrar por cor ou marca |
| Aplicação móvel nativa | O site no telemóvel deve chegar (#231, em review) | O piloto mostrar que o aviso por email não chega |
| Modelo de IA de um fornecedor externo | Os textos das pessoas saíam do servidor ([ADR-001](../adr/ADR-001-modelo-de-linguagem-local.md)) | O passo 5 falhar e o ISEP autorizar |

## O que pode mudar esta ordem

- **Feedback da review do Sprint B (FB-03, #152):** ainda não está registado, por isso não entrou aqui.
- **Testes de usabilidade (EV-03, #73):** sem resultados a 2027-01-01. Afetam sobretudo os passos 2 e 5.
- **Histórias ainda abertas no Sprint C** (US-04, US-09, US-10, US-11, US-16, US-27, US-28, US-29, US-33 e US-34): as que entrarem na `main` até 2027-01-03 saem do roadmap.
