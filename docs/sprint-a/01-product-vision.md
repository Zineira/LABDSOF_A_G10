# Visão do produto

**Estado:** Concluído · **Responsável:** Lourenço Mendes (comunidade-alvo, problema e evidência), Leonardo Gomes (restantes secções) · **Última revisão:** 2026-11-01

## Visão

No ISEP, perder um objeto não deve significar ficar sem saber se ele apareceu nem desistir de o recuperar. O Lost&Found avisa quem perdeu quando pode haver uma correspondência, com a ajuda da IA, e deixa a decisão de entrega nas mãos de pessoas.

## Comunidade-alvo

A comunidade do ISEP (Instituto Superior de Engenharia do Porto), no polo da Asprela, no Porto. O ISEP tem mais de 7 000 estudantes [E1], a que se juntam docentes, funcionários e visitantes. Os objetos perdem-se nos vários edifícios do campus (salas, laboratórios, salas de estudo, biblioteca e bar), e os que são encontrados ficam guardados em vários locais, como os Blocos B e H, sem qualquer registo [E10].

O foco são os estudantes, por serem o maior grupo: tanto quem perde como quem encontra. Quem guarda os objetos (funcionários e vigilantes) é o outro utilizador direto. Os stakeholders estão em [02-personas.md](02-personas.md#mapa-de-stakeholders).

## Product Vision Board

| Público-alvo | Necessidades | Produto | Objetivos de negócio |
|---|---|---|---|
| **Utilizadores:** quem perde, quem encontra e quem guarda os objetos. **Cliente:** o ISEP | 1. Recuperar o objeto e saber se ele apareceu, sem ter de ir perguntar. 2. Entregar o objeto à pessoa certa. 3. Saber onde entregar o que se encontrou | Serviço web de perdidos e achados do campus: registo de perda por conversa; registo único dos objetos guardados; sugestão de correspondências com IA e alternativa por regras; aviso sem detalhes do objeto; confirmação de posse no balcão | Objetivo académico: validar um produto credível para a comunidade. A longo prazo, um serviço interno pago pela instituição, sem custos para os membros |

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

Para quem perde objetos no campus do ISEP, o Lost&Found ajuda a recuperar mais objetos: em vez de ir perguntar ou publicar em grupos, a pessoa faz um único registo de perda e recebe um aviso quando pode haver correspondência. A IA sugere e as pessoas decidem: a posse é confirmada no balcão, e os membros nunca veem os objetos encontrados nem os seus detalhes privados.

Ao contrário das listas e formulários de outras instituições portuguesas, tem registo de perda online e avisos. Ao contrário dos produtos internacionais, é pensado para o processo do ISEP e para as regras portuguesas.

## Benefício para a comunidade

| Quem beneficia | O que melhora | Métrica |
|---|---|---|
| Quem perde | Mais objetos recuperados, e saber se apareceram sem ter de ir perguntar | M1 |
| Quem guarda os objetos | Passa a haver registo do que está guardado e menos perguntas ao balcão, desde que registar seja rápido | M4 |
| Quem encontra | Sabe onde entregar o objeto | M2 |
| Comunidade | Menos exposição de fotos e dados em canais públicos, e entregas com verificação registada | M5 |

Estes benefícios são objetivos, ainda por demonstrar.

## Alternativas e diferenciação

A comparação completa e as fontes estão em [../research/](../research/README.md).

| Alternativa | O que resolve | O que falta |
|---|---|---|
| Processo atual do ISEP | Guarda os objetos e faz perguntas para confirmar o dono ([C1](../research/entrevista-c1-bloco-b.md)) | Sem registo nem nada online, e com objetos em vários locais (C1) |
| Grupos de alunos | Grátis e já usados | [Hipótese] Dispersos, sem registo e com dados expostos |
| Portal do MAI | Pesquisa nacional dos objetos entregues à PSP/GNR | Não abrange estruturas locais como a do ISEP |
| Listas e regulamentos de outras faculdades (FEUP, FPCEUP, FCTUC) | Regras e prazos definidos | Sem registo de perda online nem avisos |
| Produtos internacionais (Pixit, NotLost, FoundFastApp e outros) | Registo com IA e correspondência | Não são pensados para o ISEP nem para as regras portuguesas, e a verificação é pouco descrita |
| Localizadores (AirTag e semelhantes) | Encontrar um objeto que já tenha etiqueta | Não cobrem o que não tem etiqueta |

**O que já não nos distingue:** registo com IA, correspondência automática e gestão de vários locais.

**O que nos pode distinguir:**

- **Privacidade contra reclamações falsas:** os membros nunca veem os objetos encontrados, e a posse é confirmada no balcão com detalhes privados ([12-security-and-privacy.md](12-security-and-privacy.md)).
- **Adaptação ao ISEP:** um registo único responde a um processo que hoje não tem registo e está espalhado por vários locais (C1).
- **Regras portuguesas no fluxo (depois do MVP):** prazos configuráveis (US-25, Sprint C), aviso RGPD e tratamento próprio para o Cartão de Cidadão, estes dois ainda sem história no backlog.

## Modelo de negócio

- **Quem usa:** os membros da comunidade usam o serviço sem pagar. Cobrar a quem perdeu um objeto criaria uma barreira e iria contra o objetivo de devolver mais objetos.
- **Quem paga:** o ISEP, como serviço interno, à semelhança de outros serviços do campus.
- **Custos:** alojamento, email e o hardware para o modelo de linguagem, que é local (ADR-001, aceite). A alternativa por regras permite funcionar sem IA se o custo for um problema.
- **Referência de mercado:** a FoundFastApp publica 5 000 USD/ano por localização, e a Pixit começa em 35 USD/utilizador/mês.
- **Para onde pode crescer:** outras faculdades com o mesmo problema, como as do P.Porto. Exigiria adaptar o produto ao processo de cada uma.

## Viabilidade

| Dimensão | Porque parece viável | O que pode falhar |
|---|---|---|
| Técnica | Os produtos concorrentes mostram que registo com IA e correspondência são possíveis; a alternativa por regras mantém a jornada a funcionar sem IA | 102 pontos no Sprint B podem exceder a capacidade da equipa |
| Adoção | Hoje já há quem guarde os objetos e faça perguntas para confirmar o dono (C1), por isso o produto apoia uma prática existente | **É o maior risco:** hoje não se regista nada (C1), por isso registar é trabalho novo. Ainda não sabemos se quem guarda os objetos o aceita |
| Operação | Um registo único pode cobrir os vários locais | Os locais podem funcionar de formas diferentes, e só falámos com o Bloco B (C1) |
| Legal e privacidade | Minimização de dados, retenção configurável e controlo de acessos definidos em [12-security-and-privacy.md](12-security-and-privacy.md) | Envio de texto para fora da plataforma, se o modelo for externo, e regras próprias para documentos de identificação |

## MVP

> Pergunta da review do Sprint A: o MVP proposto é a mais pequena experiência de produto credível?

**Hipótese que testa:** se quem guarda os objetos os registar e quem perdeu receber um aviso, mais objetos voltam ao dono, sem expor o que está guardado. Os riscos do produto estão em [06-assumptions-and-dependencies.md](06-assumptions-and-dependencies.md).

**Porque é a mais pequena experiência credível:** retirar qualquer passo da jornada abaixo impede que um objeto volte ao dono, ou deixa de testar a hipótese. Quase tudo o resto fica para o Sprint C. A exceção é a extração de atributos (US-11), que é o primeiro item a sair se faltar capacidade.

**Jornada:** o membro regista a perda → quem guarda regista o objeto → o sistema sugere a correspondência → quem guarda valida a sugestão, sem ver a identidade do dono → o membro recebe um aviso sem detalhes, com o código do caso → a posse é confirmada no balcão → o objeto é entregue. O detalhe está em [03-user-journeys.md](03-user-journeys.md).

| Dentro do MVP | Fora do MVP |
|---|---|
| Login e papéis (US-01, US-02) | Catálogo ou listagem de objetos encontrados para membros |
| Registo de perda pelo assistente, sem acesso ao inventário, ou por formulário (US-05, US-31) | Comunicação de objetos por quem os encontrou (US-09) |
| Acompanhamento dos próprios registos (US-06) | Limite de tentativas e auditoria (US-23, US-03) |
| Registo e inventário dos objetos, com o local onde estão guardados (US-08, US-26) | Retenção automática (US-25) |
| Escolha do local a partir do catálogo de espaços (US-30) | Mecanismo de participação (US-28, US-29) |
| Sugestão com IA, validada ou rejeitada por quem guarda, e alternativa por regras (US-11, US-12, US-13, US-14, US-15) | Indicadores e dashboard operacional (US-27, EN-10) |
| Aviso sem detalhes do objeto (US-17) | Pedido de mais detalhes (US-33) |
| Confirmação de posse e entrega no balcão, com o código do caso (US-20, US-21, US-24) | |
| Informação simples sobre onde entregar um objeto encontrado (US-32) | |

**O que testa a hipótese e o que responde ao enunciado:** para testar a hipótese bastam o formulário (US-31), o registo e o inventário dos objetos (US-08, US-26), a correspondência por regras (US-13), a validação por quem guarda (US-14), o aviso (US-17) e a confirmação e entrega no balcão (US-20, US-21, US-24). O enunciado pede ainda autenticação e papéis (6.6), aqui com login simulado (US-01, US-02), uma integração externa (6.5), que é o catálogo de espaços (US-30), e um fluxo com IA (5.6), que é a sugestão de correspondências (US-11, US-12, US-15). As regras são também a baseline e o fallback sem IA que o enunciado pede (5.6.2). A IA não está aqui só por ser requisito: [Hipótese] encontra pares que as regras perdem, e a avaliação compara as duas (EV-02). O assistente (US-05) não é exigido pelo enunciado: é uma aposta, comparada com o formulário no teste de usabilidade (EV-03). A US-06 e a US-32 não são necessárias para testar a hipótese: a primeira mostra a quem perdeu o estado do registo e a segunda ajuda os objetos a chegar ao balcão (M2).

**Alinhamento com o backlog:** este MVP segue a resposta ao FB-01 em [12-security-and-privacy.md](12-security-and-privacy.md) e o backlog revisto nos PRs #89 e #102.

## Métricas de sucesso

Hoje não há registos nem números no ISEP (C1), por isso a maioria das baselines só existe depois de o produto começar a ser usado. Os alvos são propostas da equipa, a rever com os primeiros dados.

| # | Métrica | Baseline | Alvo | Como medir |
|---|---|---|---|---|
| M1 | **Métrica principal.** Quem perdeu um objeto e o recuperou | 47% (9 de 19, I1; indicativo) | Definir após 4 semanas de uso; deve subir | Repetir o inquérito; dados do produto como apoio |
| M2 | Quem encontra um objeto e o entrega num balcão | 45% (13 de 29, I1; indicativo) | Definir após 4 semanas de uso; deve subir | Repetir o inquérito |
| M3 | Tempo entre quem guarda validar a sugestão e o aviso | Não existe: hoje não há aviso (C1) | Até 5 minutos em 95% dos casos | Dados do produto |
| M4 | Tempo para registar um objeto | Hoje não há registo (C1) | Até 1 minuto | Teste de usabilidade com uma pessoa a fazer de vigilante (EV-03); com os balcões fica por medir (A1) |
| M5 | Entregas contestadas | Desconhecida: sem registos (C1) | 0 | Dados do produto e casos reportados |

A qualidade das sugestões da IA é avaliada em [11-responsible-ai.md](11-responsible-ai.md).

## Mecanismo de participação

> O enunciado (5.5) pede pelo menos um mecanismo que incentive participação construtiva.

**Mecanismo:** agradecimento de quem recuperou o objeto (US-28) e histórico pessoal de contribuições (US-29). Fica para o Sprint C, porque não é necessário para testar a hipótese do MVP.

| Pergunta | Resposta |
|---|---|
| Que comportamento incentiva? | Entregar os objetos encontrados, em vez de os deixar onde estão ou de os publicar em grupos |
| Porque beneficia o utilizador ou a comunidade? | Quem entrega fica a saber que o objeto chegou ao dono, que é uma das suas dores. Mais objetos entregues significa mais objetos devolvidos |
| Como se evita abuso ou manipulação? | Só quem concluiu uma entrega registada pode agradecer, uma vez por entrega. O histórico conta só entregas confirmadas no balcão, e não há pontos, prémios nem rankings que valha a pena manipular |
| Pode excluir, expor ou desencorajar utilizadores? | Não revela identidades em nenhum sentido e o histórico só é visível para o próprio, por isso não expõe nem compara ninguém. Quem entrega sem conta não tem histórico, mas continua a poder entregar objetos |
| Como pode o utilizador controlar ou desativar? | O agradecimento é opcional. O histórico é opt-in e pode ser desativado a qualquer momento |
