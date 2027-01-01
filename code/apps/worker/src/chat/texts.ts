import { Draft, Field, Kind } from './draft.js';
import { alreadySaid } from './rules.js';
import { formatInterval, type Interval } from './when.js';
import { formatPlace, type Place } from './where.js';

// Perguntas fixas: usadas sempre nos campos simples e, sem modelo, também nos detalhes.
export function question(field: Field, draft: Draft): string {
  const lost = draft.kind !== 'found';
  switch (field) {
    case 'kind':
      return 'Perdeste ou encontraste um objeto? Podes responder, por exemplo, «perdi o meu casaco» ou «encontrei umas chaves».';
    case 'description':
      return lost ? 'Que objeto perdeste?' : 'Que objeto encontraste?';
    case 'location':
      return lost
        ? 'Em que sala ou local o perdeste? Se não tiveres a certeza, diz o último sítio onde te lembras de o ter.'
        : 'Em que sala ou local o encontraste?';
    case 'timeDescription':
      return lost
        ? 'Quando o perdeste? Pode ser aproximado, por exemplo «ontem à tarde» ou «hoje por volta das 10h».'
        : 'Quando o encontraste? Pode ser aproximado, por exemplo «hoje por volta das 10h».';
    case 'details':
      return `${
        lost
          ? `Que detalhes permitem reconhecer: ${draft.description}?`
          : `Que detalhes tem: ${draft.description}?`
      } Por exemplo ${detailExamples(draft)}. ${privacyNote(draft.kind)}`;
  }
}

/** Exemplos de detalhes, sem a cor e a marca se a descrição já as disser (#223). */
function detailExamples({ kind, description }: Draft): string {
  const said = alreadySaid(description);
  const examples = [
    ...(said.colour ? [] : ['cor']),
    ...(said.brand ? [] : ['marca']),
    'autocolantes',
    'danos',
  ];
  return `${examples.join(', ')} ou o que ${kind === 'found' ? 'tem' : 'tinha'} dentro`;
}

export function privacyNote(kind: Kind | undefined): string {
  return kind === 'found'
    ? 'Estes detalhes servem para confirmar, mais tarde, quem é o dono.'
    : 'Estes detalhes servem para confirmar, mais tarde, que o objeto é teu.';
}

/** Quando a hora da perda não se percebe: volta a perguntar, com exemplos. */
export const TIME_AGAIN =
  'Não consegui perceber quando foi. Diz o dia e, se souberes, a hora, por exemplo «hoje», «ontem à tarde» ou «30/11 às 14h». Se não souberes, diz «não sei».';

/** O resumo que a pessoa confirma antes de gravar (US-05). */
export function confirmation(
  draft: Draft,
  lost?: { place: Place; when: Interval },
): string {
  const lines = [
    `Objeto: ${draft.description}`,
    `Local: ${lost ? formatPlace(lost.place) : draft.location}`,
    `Quando: ${lost ? formatInterval(lost.when) : draft.timeDescription}`,
    `Detalhes (privados): ${draft.details}`,
  ].join('\n');
  const intro =
    draft.kind === 'found'
      ? 'Confirma o objeto encontrado:'
      : 'Confirma a tua perda:';
  return `${intro}\n${lines}\nEstá certo? Responde «sim» para registar, ou diz o que queres mudar.`;
}

export const CORRECTION_HELP =
  'Diz o que queres mudar, por exemplo «foi na B202» ou «foi ontem à tarde». Se estiver tudo certo, responde «sim».';

/** Depois de a pessoa confirmar. */
export function done(draft: Draft): string {
  const another = 'Se quiseres registar outro objeto, é só dizer.';
  return draft.kind === 'found'
    ? `Obrigado! Registei o objeto encontrado. Se ainda o tiveres contigo, entrega-o na portaria. ${another}`
    : `Obrigado! Registei a tua perda. Vês o estado dela em «As minhas perdas». ${another}`;
}
