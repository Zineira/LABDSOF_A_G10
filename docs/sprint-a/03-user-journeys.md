# Jornadas do utilizador

**Estado:** Rascunho · **Responsável:** Leonardo Gomes · **Última revisão:** 2026-11-01

Estas jornadas descrevem o produto proposto e ainda não foram testadas com utilizadores. As personas são as do doc 02. "Quem guarda" é o vigilante da portaria ou o funcionário que recebe os objetos noutro local, como o Bloco B (C1).

## Jornada principal: recuperar um objeto perdido

**Começa** quando um membro da comunidade dá pela falta de um objeto. **Acaba** quando o objeto lhe é entregue no balcão, depois de confirmada a posse.

Em nenhum passo o membro vê objetos encontrados. A IA sugere, quem guarda pode rejeitar a sugestão, e a entrega é decidida por uma pessoa, no balcão.

| # | Passo | Ator | O que acontece |
|---|---|---|---|
| 1 | Registar a perda | Membro | Descreve o que perdeu, onde e quando, em conversa com o assistente ou num formulário. Confirma o resumo antes de gravar. O assistente não tem acesso ao inventário e nunca diz se há correspondência (US-05, US-30, US-31) |
| 2 | Registar o objeto | Quem guarda | Quando recebe um objeto, regista a categoria, a descrição, o local onde foi encontrado, o local onde fica guardado e os detalhes privados, e etiqueta-o com o código de custódia. A partir do Sprint C, se quem o encontrou já o tiver registado na plataforma, confirma a receção e completa os dados. O objeto só entra no sistema nesse momento (US-08, US-09) |
| 3 | Fazer o matching | Sistema | A IA compara perdas e objetos em segundo plano, sem acesso aos detalhes privados, e atribui um score. Se houver um suposto dono, sugere a correspondência a quem guarda. Se não houver, o registo fica em aberto (US-12, US-15) |
| 4 | Rever a sugestão | Quem guarda | Vê do registo de perda só a descrição, a categoria, o local e a data, sem o nome nem o email do dono, e cada consulta fica na auditoria. A partir do Sprint C, pode rejeitar a sugestão, e o registo fica em aberto (US-12, US-14) |
| 5 | Pedir mais detalhes | Quem guarda e suposto dono | Só no Sprint C, e só se o score não for alto e a descrição for vaga. Quem guarda envia um pedido com texto genérico, sem dados do objeto encontrado, e o suposto dono completa a descrição com o assistente. A correspondência volta a correr. Se não houver pedido, o registo fica em aberto (US-33) |
| 6 | Avisar | Sistema | Com score alto, envia um email a dizer que o objeto pode ter sido encontrado, com o balcão e o código do caso, sem detalhes do objeto. O registo passa a "Possível correspondência" (US-06, US-17) |
| 7 | Confirmar a posse | Quem guarda | Abre o caso com o código do caso, faz perguntas sobre os detalhes privados, confirma a identidade e regista o resultado e a forma como a identidade foi confirmada, sem copiar o número do documento (US-20, US-21) |
| 8 | Entregar | Quem guarda | Na mesma ida ao balcão, entrega o objeto e regista a entrega com o código do caso. O objeto passa a "Entregue" e o registo de perda a "Resolvido" (US-24) |

Os passos 1 e 2 podem acontecer por qualquer ordem: a correspondência corre sempre que entra um novo registo de perda ou de objeto.

![Jornada principal em BPMN](../diagrams/jornada-principal.svg)

Fonte: [jornada-principal.bpmn](../diagrams/jornada-principal.bpmn). Um registo em aberto volta a ser comparado sempre que entra um novo objeto ou uma nova perda.

**Exemplo concreto** (ilustrativo, com personas fictícias, e com o pedido de detalhes previsto para o Sprint C)**:** ao fim da tarde, a Marta percebe que não tem o carregador. Escreve ao assistente: «perdi o meu carregador branco na B201 esta tarde». O assistente pergunta só o que falta, ela confirma o resumo e não precisa de ir à portaria. Entretanto, alguém entrega um carregador à Rosa, na Portaria H. A Rosa regista-o, com a descrição «carregador branco com um autocolante azul», e guarda como detalhe privado que tem um risco na ficha. A IA sugere o registo da Marta, mas o score não é alto, porque a descrição dela é vaga. A Rosa vê a sugestão, sem saber de quem é o registo, e pede mais detalhes. A Marta recebe um pedido genérico e acrescenta: «tem um autocolante azul». A correspondência volta a correr, o score sobe e a Rosa não rejeita a sugestão. A Marta recebe um email com o código do caso, a pedir que passe pelo balcão da Portaria H, sem mais detalhes. No balcão, mostra o código e o cartão de estudante e responde à pergunta da Rosa sobre a ficha. A Rosa regista a confirmação e entrega-lhe o carregador.

**Se algo falhar:**

| Falha | O que acontece | Quem é afetado |
|---|---|---|
| Modelo de linguagem indisponível | O assistente continua com perguntas fixas e avisa que está sem IA. A correspondência passa a regras, e as sugestões ficam marcadas como sem IA (US-13) | O membro continua a registar a perda. Falta definir quando é que uma sugestão por regras gera aviso |
| Assistente indisponível | A página aponta para o formulário, que continua a funcionar | O membro regista a perda pelo formulário |
| Email indisponível | O envio é repetido e, se falhar sempre, a mensagem fica na dead-letter queue e nos logs. O estado do registo continua visível na aplicação | O membro pode só saber da correspondência quando consultar a aplicação |
| Catálogo de espaços indisponível | Usa a cache ou aceita texto livre, assinalado como tal | A correspondência por local pode ficar menos fiável |
| Score alto errado | A partir do Sprint C, quem guarda pode rejeitar a sugestão. Se o aviso sair, nada é entregue sem a confirmação no balcão | O membro pode ir ao balcão sem necessidade |
| O suposto dono não completa a descrição | O registo fica em aberto e não sai aviso. O limite de pedidos está na US-33 | O membro pode não ser avisado |

## Jornadas secundárias

### Entregar um objeto encontrado

**Ator:** Tiago, que encontrou um objeto. **Objetivo:** entregá-lo sem esforço.

1. Consulta na aplicação onde e a que horas pode entregar o objeto, sem precisar de login (US-32).
2. A partir do Sprint C, pode registar o objeto na plataforma antes de o entregar. Até lá, entrega-o diretamente (US-09).
3. Leva-o ao balcão.
4. Se o objeto já estiver registado, quem guarda confirma a receção na plataforma e completa os dados. Se não estiver, regista-o (US-08). Em ambos os casos, etiqueta-o.
5. O objeto só entra no sistema, e na correspondência, depois deste passo. Se o Tiago quiser, fica também registado quem o entregou.

No Sprint C, o Tiago poderá receber um agradecimento anónimo e ativar um histórico das suas contribuições (US-28, US-29).

![Entregar um objeto encontrado em BPMN](../diagrams/entregar-objeto.svg)

Fonte: [entregar-objeto.bpmn](../diagrams/entregar-objeto.bpmn).

### Receber e encontrar um objeto em custódia

**Ator:** Rosa. **Objetivo:** ter o que está guardado registado e encontrá-lo depressa.

1. Regista o objeto, ou confirma a receção de um objeto já registado por quem o encontrou, e acrescenta os detalhes privados (US-08).
2. Etiqueta-o com o código de custódia e guarda-o.
3. Corrige os atributos sugeridos pela IA, se for preciso (US-11).
4. Consulta o inventário por estado, categoria, local ou código (US-26).

![Receber e encontrar um objeto em custódia em BPMN](../diagrams/receber-encontrar-objeto.svg)

Fonte: [receber-encontrar-objeto.bpmn](../diagrams/receber-encontrar-objeto.bpmn).

### Perda sem correspondência

**Ator:** Marta. **Objetivo:** saber o estado sem voltar várias vezes à portaria.

1. Regista a perda e vê o estado "Aberto" (US-05, US-06).
2. Enquanto não houver correspondência, ou se o score continuar baixo, não recebe nenhum aviso. O registo continua a entrar na correspondência quando chegam novos objetos.
3. No fim do prazo configurado, o registo passa a "Expirado" (US-25, Sprint C).

Os passos 1 e 2 estão no diagrama da jornada principal, nos ramos "O registo fica em aberto".

### Posse não confirmada

**Ator:** Rosa, perante alguém que não consegue responder às perguntas. **Objetivo:** não entregar o objeto à pessoa errada.

1. Faz a confirmação final sobre os detalhes privados, que a pessoa nunca vê.
2. Se as respostas ou a identidade não confirmarem a posse, rejeita e regista o motivo (US-21).
3. O objeto continua em custódia e disponível para outras correspondências.

Esta jornada está no diagrama da jornada principal, no ramo "Não" de "Posse confirmada?".

### Ir ao balcão sem ter recebido aviso (a confirmar)

**Ator:** um membro ou visitante que prefere perguntar diretamente. **Objetivo:** recuperar o objeto.

1. A pessoa descreve o que perdeu.
2. Quem guarda procura no inventário, sem mostrar a lista à pessoa (US-26).
3. Se encontrar um objeto possível, confirma a posse e a identidade e entrega-o. Esta pessoa não tem código do caso, e falta definir como se regista a entrega nesse caso (a US-24 exige o código).

![Ir ao balcão sem ter recebido aviso em BPMN](../diagrams/balcao-sem-aviso.svg)

Fonte: [balcao-sem-aviso.bpmn](../diagrams/balcao-sem-aviso.bpmn).

<!--
## Decisões em aberto

Este rascunho segue o PR #89, ainda aberto. As US-31 a US-33 só existem nesse PR, e a US-20 e a US-21 mudam de significado com ele. Estes pontos ainda estão por fechar:

- **Triagem no Sprint B:** a US-17 só avisa se quem guarda não tiver rejeitado a sugestão, mas a rejeição (US-14) só entra no Sprint C.
- **Descrição ou detalhes privados:** as marcas e os danos ajudam a IA a distinguir objetos, mas os detalhes privados não vão para o modelo (US-08, US-15). O exemplo acima assume que uma marca visível, como o autocolante, fica na descrição.
- **Valor do score alto:** falta definir o limiar do aviso e quem é avisado quando há vários candidatos.
- **Entrega sem aviso:** a US-24 exige o código do caso, que só vem no aviso.
- **Avaliação de segurança:** o doc 12 ainda tem de refletir a triagem, o código do caso e o risco de dedução (T-01, T-08, T-09, T-19).
-->
