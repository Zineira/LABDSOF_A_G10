# Visão do produto

**Estado:** Rascunho · **Responsável:** Lourenço Mendes (comunidade-alvo, problema e evidência) · **Última revisão:** 2026-10-30

## Visão

<!-- A preencher: uma ou duas frases. Porque existe o produto e que mudança positiva queremos criar? -->

## Comunidade-alvo

A comunidade do ISEP (Instituto Superior de Engenharia do Porto), no polo da Asprela, no Porto. O ISEP tem mais de 7 000 estudantes [E1], a que se juntam docentes, funcionários e visitantes. Os objetos perdem-se nos vários edifícios do campus (salas, laboratórios, salas de estudo, biblioteca e bar), e os que são encontrados ficam guardados em vários locais, como os Blocos B e H, sem qualquer registo [E10].

O foco são os estudantes, por serem o maior grupo: tanto quem perde como quem encontra. Quem guarda os objetos (funcionários e vigilantes) é o outro utilizador direto. Os stakeholders estão em [02-personas.md](02-personas.md#mapa-de-stakeholders).

## Product Vision Board

| Público-alvo | Necessidades | Produto | Objetivos de negócio |
|---|---|---|---|
| <!-- Quem são os utilizadores e quem é o cliente? --> | <!-- Que problema resolve? O mais importante primeiro. --> | <!-- O que é? Que 3 a 5 funcionalidades o distinguem? --> | <!-- Como gera valor para quem o desenvolve? --> |

## Problema

**Porque é um problema de resiliência.** Perder um objeto é uma disrupção pequena mas frequente no dia a dia do campus: quase metade dos estudantes inquiridos já perdeu algo no ISEP (19 de 41), e mais de metade desses não o recuperou (10 de 19) [E9]. Hoje, a comunidade recupera mal destas disrupções: não há registo, a procura é só presencial e cada local funciona à sua maneira [E10]. O produto encurta o caminho de volta à normalidade: quem perde regista uma vez e é avisado, e quem guarda passa a ter um registo único.

Hoje, quem encontra um objeto no ISEP entrega-o num dos locais onde se guardam objetos (por exemplo, os Blocos B e H), deixa-o onde está ou publica-o nos grupos de alunos. Não há registo do que está guardado, e a procura é só presencial [E10]. Quem perdeu um objeto só sabe se foi entregue indo perguntar, e muitas vezes nunca chega a recuperá-lo [E5][E6][E9]. Não há nenhuma página, regulamento ou listagem pública sobre perdidos e achados no ISEP [E3].

**Quem sofre com isto:**

- **Quem perde** muitas vezes só dá pela falta horas ou dias depois e não sabe onde perdeu o objeto. Para saber se foi entregue, tem de ir perguntar, e muitas vezes não o recupera: 10 de 19 não o recuperaram [E5][E6][E9].
- **Quem encontra** não sabe a quem entregar nem se o objeto chega ao dono. Muitos publicam-no em grupos em vez de o entregar: 12 de 29 fizeram-no, e 3 deixaram-no onde estava [E9].
- **Quem guarda os objetos** (funcionários e vigilantes) atende quem pergunta por eles sem registo do que está guardado, e confirma quem é o dono só com perguntas sobre o objeto [E10].

**Consequências de não resolver:**

- Objetos que não voltam ao dono: perda de dinheiro para os estudantes e, no caso dos documentos, o incómodo de pedir uma segunda via.
- Tempo perdido a procurar e a perguntar, para quem perdeu e para quem guarda os objetos [E6][E10].
- Os grupos de alunos continuam a ser a alternativa, com fotos e dados expostos e risco de publicações falsas [E8].
- [Hipótese] Objetos entregues à pessoa errada: a posse é confirmada só com perguntas, e não fica registado como [E10].
- Os objetos que ninguém reclama ficam guardados até ao fim do semestre e seguem depois para o gabinete de manutenção [E10].

Os pressupostos por trás deste problema, e como os vamos validar, estão em [06-assumptions-and-dependencies.md](06-assumptions-and-dependencies.md).

## Evidência do problema

Separamos o que já está confirmado do que ainda é suposição. A pesquisa completa está em [../research/](../research/README.md).

| # | Evidência | Fonte | Tipo |
|---|---|---|---|
| E1 | O ISEP tem mais de 7 000 estudantes | [Manual de acolhimento do ISEP 2025/26](https://www.isep.ipp.pt/files/isep_manual_acolhimento_25_26.pdf) | Evidência |
| E2 | A empresa de segurança contratada trata dos perdidos e achados segundo as determinações do ISEP, e a Portaria H tem vigilante 24 h | [Caderno de encargos de vigilância do ISEP, 2020, cl. 12.ª](https://portal.isep.ipp.pt/intranet/info/PublicDocumentDownload.aspx?f=986674) | Evidência (contrato de 2020; vigência por confirmar) |
| E3 | Não há página, regulamento nem listagem pública sobre perdidos e achados no ISEP | Pesquisa em ipp.pt e isep.ipp.pt a 2026-10-29 ([research](../research/README.md)) | Evidência |
| E4 | Outras faculdades portuguesas tiveram de criar regulamentos e listagens próprias (FEUP, FPCEUP, FCTUC): o problema é reconhecido em comunidades semelhantes | [FEUP](https://fe.up.pt/perdidoseachados/), [FPCEUP](https://sigarra.up.pt/fpceup/pt/web_gessi_docs.download_file?p_name=F1771905115/Regulamento_Perdidos_Achados_04022020.pdf), [FCTUC](https://pages.uc.pt/site/assets/files/1126410/regulamento_perdidos_e_achados_vf_signed.pdf) | Evidência |
| E5 | Um estudante perdeu uma camisola numa sala e só deu pela falta ao fim do dia. No dia seguinte procurou na sala e na portaria e não a recuperou | Relato recolhido pela equipa ([research](../research/README.md#entrevistas)) | Relato informal (n=1) |
| E6 | Um estudante perdeu um carregador numa sala de estudo e deu pela falta em duas horas. Foi à portaria quase todos os dias durante uma semana, e o carregador só lá apareceu ao fim dessa semana | Relato recolhido pela equipa ([research](../research/README.md#entrevistas)) | Relato informal (n=1) |
| E7 | Os objetos que mais aparecem no Bloco B são cartões, periféricos, carregadores e guarda-chuvas | [Chamada com o Bloco B (C1)](../research/entrevista-c1-bloco-b.md), pergunta 6 | Evidência (relato de uma funcionária) |
| E8 | Há publicações falsas em grupos de Facebook e páginas falsas de perdidos e achados | [Full Fact](https://fullfact.org/online/facebook-hoax-posts-deception/) | Evidência (outro contexto) |
| E9 | 19 de 41 estudantes já perderam um objeto no ISEP, e 10 desses 19 não o recuperaram. 10 só deram pela falta no dia seguinte ou mais tarde, e nenhum dos 13 que responderam foi ao balcão mais de uma vez. Dos 29 que já encontraram um objeto, 12 publicaram-no em grupos e 3 deixaram-no onde estava | [Inquérito aos estudantes (I1)](../research/README.md#inquéritos), 41 respostas | Evidência (amostra de conveniência) |
| E10 | No Bloco B não há registo dos objetos e a procura é só presencial. A posse confirma-se com perguntas sobre o objeto, os objetos ficam guardados até ao fim do semestre e há vários locais (Blocos B e H) | [Chamada com o Bloco B (C1)](../research/entrevista-c1-bloco-b.md), perguntas 1 a 4 e 7 | Evidência (relato de uma funcionária; não observado) |
| E11 | Quantos objetos chegam aos locais de recolha e quantos voltam ao dono | Não há números, porque não há registo ([C1](../research/entrevista-c1-bloco-b.md), pergunta 5) | Suposição, por validar |

Os relatos E5 e E6 foram contados de memória e servem para formular hipóteses, não para medir frequência. E7 e E10 vêm de uma única chamada com uma funcionária do Bloco B, que pode não representar os outros locais. A evidência de outro contexto (E8) mostra que o problema existe noutros sítios, mas não prova que se repete no ISEP.

## Proposta de valor

<!-- A preencher: para quem, que problema resolve, como, e em que difere das alternativas. -->

## Benefício para a comunidade

<!-- A preencher: que resultado mensurável melhora (ver métricas de sucesso). -->

## Alternativas e diferenciação

<!-- A preencher: o que existe hoje (concorrentes, redes sociais, processo manual da segurança) e o que nos distingue. Detalhe em ../research/. -->

## Modelo de negócio

<!-- A preencher: quem paga, como, e para onde pode crescer. -->

## Viabilidade

<!-- A preencher: porque é que é possível construir e adotar. -->

## MVP

> Pergunta da review do Sprint A: o MVP proposto é a mais pequena experiência de produto credível?

<!-- A preencher: que hipótese o MVP testa. Riscos do produto em 06-assumptions-and-dependencies.md. -->

| Dentro do MVP | Fora do MVP |
|---|---|
|  |  |
|  |  |

## Métricas de sucesso

| Métrica | Baseline | Alvo | Como medir |
|---|---|---|---|
|  |  |  |  |
|  |  |  |  |
|  |  |  |  |

## Mecanismo de participação

> O enunciado (5.5) pede pelo menos um mecanismo que incentive participação construtiva.

| Pergunta | Resposta |
|---|---|
| Que comportamento incentiva? | <!-- A preencher --> |
| Porque beneficia o utilizador ou a comunidade? |  |
| Como se evita abuso ou manipulação? |  |
| Pode excluir, expor ou desencorajar utilizadores? |  |
| Como pode o utilizador controlar ou desativar? |  |
