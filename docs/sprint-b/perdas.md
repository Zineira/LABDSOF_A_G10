# Registo de perdas (F1)

Como se regista uma perda pelo formulário (US-31, #98) e o que acontece a seguir.

## O formulário

Na página inicial, ao lado do assistente. Pede o mesmo que o assistente:

| Campo | Obrigatório | Notas |
|---|---|---|
| O que perdeste? | Sim | Até 500 caracteres |
| Onde | Sim | Edifício e, se souber, uma ou mais salas do catálogo (US-30, [espaços](espacos.md)). Se o local não estiver na lista, "Outro local" em texto livre. Sem catálogo, só o texto livre |
| Quando | Sim | O dia e, se souber, entre que horas. Sem horas, é o dia todo. Não pode ser no futuro |
| Mais detalhes | Não | Cor, marca, autocolantes, o que tinha dentro |

Antes de gravar, a pessoa vê um resumo e confirma. Se a api falhar, o que escreveu fica no formulário.

**Local e hora aproximados:** só o edifício, várias salas ou um local escrito à mão dão `approximateLocation: true`. A api aplica a mesma regra, para quem a chama diretamente não fazer passar texto livre por uma sala exata. A hora é sempre um intervalo (`lostFrom`, `lostTo`): sem horas, o dia todo até agora.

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

## Estados

| Estado | Quando |
|---|---|
| `OPEN` | Registada, à procura de correspondências |
| `POSSIBLE_MATCH` | O vigilante validou uma sugestão (US-14) |
| `RESOLVED` | Entregue ao dono no balcão (US-24) |
| `CANCELLED` | O dono cancelou |
| `EXPIRED` | Passou o prazo sem correspondência |

## O que falta

| O quê | Porquê | Com |
|---|---|---|
| O assistente dar os mesmos campos (códigos de espaço e intervalo) e publicar o evento | Hoje o assistente grava o local e a hora em texto, que a correspondência não consegue comparar. Essas perdas ficam com o dono e o estado, mas sem evento | US-05 (#35) |
| O dono e a passagem a `RESOLVED` para o balcão (`LostReportOwners`, `LostReportResolver`) | As interfaces estão nos PR #208 e #210 | Depois do merge desses PR |
