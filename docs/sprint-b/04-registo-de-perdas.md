# Registo de perdas (F1)

**Estado:** Rascunho · **Responsável:** Lourenço Mendes (F1) · **Última revisão:** 2026-12-30

Como se regista uma perda, pelo formulário (US-31, #98) ou pelo assistente (US-05, #35), e o que acontece a seguir.

## O formulário

Na página inicial, ao lado do assistente. Pede o mesmo que o assistente:

| Campo | Obrigatório | Notas |
|---|---|---|
| O que perdeste? | Sim | Até 500 caracteres |
| Onde | Sim | Edifício e, se souber, uma ou mais salas do catálogo (US-30, [espaços](05-integracao-catalogo-de-espacos.md)). Se o local não estiver na lista, "Outro local" em texto livre. Sem catálogo, só o texto livre |
| Quando | Sim | O dia e, se souber, entre que horas. Sem horas, é o dia todo. Não pode ser no futuro |
| Mais detalhes | Não | Cor, marca, autocolantes, o que tinha dentro |

Antes de gravar, a pessoa vê um resumo e confirma. Se a api falhar, o que escreveu fica no formulário.

**Local e hora aproximados:** só o edifício, várias salas ou um local escrito à mão dão `approximateLocation: true`. A api aplica a mesma regra, para quem a chama diretamente não fazer passar texto livre por uma sala exata. A hora é sempre um intervalo (`lostFrom`, `lostTo`): sem horas, o dia todo até agora.

## O assistente (US-05)

O assistente pede o mesmo que o formulário: o objeto, o local, a hora e os detalhes. Uma frase pode preencher vários campos ("perdi a mochila na B201 ontem à tarde"), e só pergunta o que falta.

- **O local** passa aos códigos do catálogo com regras fixas (`code/apps/worker/src/chat/where.ts`): "B201" ou "sala B 201" dá uma sala, "bloco B" ou "edifício B" dá o edifício. Sem nenhum código, fica o texto, como no "Outro local" do formulário. Uma sala só é exata se for uma; o resto é aproximado.
- **A hora** passa a um intervalo (`when.ts`): "ontem à tarde", "hoje por volta das 10h" (uma hora antes e depois), "30/11 às 14h", "dia 2 de manhã", "quarta à noite", "entre as 10h e as 12h", "há bocado". "Não sei" dá os últimos 7 dias. Uma hora que não se percebe, ou no futuro, volta a ser perguntada, com exemplos.
- **Antes de gravar**, o assistente mostra o resumo com o local e a hora como vão ficar, e só grava depois de um «sim». Outra resposta é uma correção ("foi na B202", "foi ontem à tarde"), e o resumo volta a aparecer. Sem modelo, as correções de sala, edifício e hora também se reconhecem.
- A api grava a perda pelo mesmo caminho do formulário, com as mesmas validações, e publica `LostItemReported`. Guarda também o local e a hora como a pessoa os disse.
- Os detalhes continuam a nunca ir para o modelo (US-15).

## Na api

- `POST /lost-items` grava a perda em nome de quem tem a sessão, com o estado `OPEN`, e publica `LostItemReported` pelo outbox, na mesma transação (ADR-005).
- O evento segue o contrato (`code/contracts/events/LostItemReported.v1.schema.json`):
  - não leva o dono;
  - a descrição e os detalhes vão sem os dados pessoais que se reconhecem (emails, telefones, NIF, IBAN), com as mesmas regras do worker (US-15), e cortados a 500 caracteres. Ficam gravados como a pessoa os escreveu, para o dono os ver.
- `GET /lost-items/{id}` só mostra a perda ao dono, ao vigilante e ao administrador. A de outro membro dá 404, como se não existisse.

## As minhas perdas (US-06)

- Em `/minhas-perdas` (ligação "As minhas perdas" no cabeçalho), cada membro vê as suas perdas, as mais recentes primeiro, com o estado e a data da última alteração. Vem de `GET /me/lost-items`.
- Quando o vigilante valida uma sugestão, a F4 publica `SuggestionValidated`. A F1 tem um consumidor próprio (`api.lost-reports`) que passa a perda de `OPEN` a `POSSIBLE_MATCH` e guarda o código do caso e o balcão (nome e horário). O aviso por email continua a ser da F5, que recebe o mesmo evento.
- Com uma possível correspondência, a lista diz só onde e quando ir ao balcão e o código do caso: nada do objeto encontrado (FB-01). Nos outros estados, o código e o balcão não aparecem.
- Uma segunda validação para a mesma perda não muda nada: fica o primeiro caso.

## Editar e cancelar (US-07)

Só o dono, a partir de `/lost-items/{id}` (chega-se lá por «As minhas perdas»). A perda de outra pessoa dá 404.

| Ação | Quando | O que acontece |
|---|---|---|
| Editar (`PATCH /lost-items/{id}`) | Só em `OPEN` | Substitui os campos do formulário, com as mesmas validações, e publica outra vez `LostItemReported`. O local e a hora em texto do assistente são apagados |
| Cancelar (`POST /lost-items/{id}/cancel`) | Em `OPEN` ou `POSSIBLE_MATCH`, sem posse aprovada no balcão | Passa a `CANCELLED`. Na mesma transação, as sugestões por decidir ou validadas ficam `OBSOLETE` |

Fora destes estados a api responde 409.

- **Correspondência depois de editar:** o worker volta a pontuar os pares dessa perda quando o conteúdo mudou, também os que antes ficaram abaixo do limiar. A api não repete uma sugestão que já exista: se estiver por decidir, atualiza-lhe a pontuação; um par rejeitado continua rejeitado. Se o par ficar abaixo do limiar, a sugestão por decidir mantém a pontuação anterior e é o vigilante que decide.
- **Depois de cancelar:** o código do caso deixa de abrir, o objeto pode ser validado para outra pessoa, e uma sugestão nova para a perda cancelada é ignorada. O mesmo acontece com uma perda resolvida ou expirada (US-25). O worker continua a ter a cópia da perda: quem a filtra é a api.

## Os meus dados (US-04)

Em `/os-meus-dados`, cada membro vê o que o sistema guarda sobre si, descarrega-o em JSON e apaga-o, depois de confirmar. Vem de `GET /me/data` e `DELETE /me/data`.

| O quê | Ao apagar |
|---|---|
| Perdas | As que estão por resolver passam a `CANCELLED`. De todas saem o dono e o texto; ficam o estado, as datas e os códigos de espaço, pela mesma regra do fim do prazo (US-25) |
| Perda com a posse aprovada | Fica até à entrega, porque o vigilante precisa dela. As outras apagam-se na mesma, e a página diz qual ficou e porquê |
| Sugestões e decisões do balcão | Ficam para as estatísticas, sem a explicação, o motivo da rejeição e o código do caso |
| Avisos | São apagados |
| Preferência de avisos | Volta ao valor inicial (na aplicação e por email) |
| Objetos que entregou | Deixam de estar ligados à pessoa. A exportação só diz quantos são (FB-01) |
| Cópia no worker | A api publica `LostItemErased` por cada perda, e o worker apaga a cópia e os pares. Um `LostItemReported` atrasado dessa perda é ignorado |
| Outbox | Os eventos com a descrição são apagados, mesmo os já publicados |

Na api é tudo numa transação. A cópia no worker sai logo a seguir, quando o evento chega.

**O que não se apaga:** a conta (o login é simulado), os emails já recebidos, e as cópias de segurança e a dead-letter queue, que expiram por rotação.

**Limitação conhecida:** o bloqueio por posses rejeitadas (US-23) conta as perdas da pessoa. Quem apagar os seus dados deixa de estar bloqueado.

## Estados

| Estado | Quando |
|---|---|
| `OPEN` | Registada, à procura de correspondências |
| `POSSIBLE_MATCH` | O vigilante validou uma sugestão (US-14) |
| `RESOLVED` | Entregue ao dono no balcão (US-24) |
| `CANCELLED` | O dono cancelou |
| `EXPIRED` | Passou o prazo sem ser resolvida e sem um objeto à espera no balcão (US-25) |

## O que falta

| O quê | Porquê | Com |
|---|---|---|
| O dono e a passagem a `RESOLVED` para o balcão (`LostReportOwners`, `LostReportResolver`) | As interfaces estão nos PR #208 e #210 | Depois do merge desses PR |
