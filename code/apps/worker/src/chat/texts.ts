import { Draft, Field, Kind } from './draft.js';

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
          ? `Que detalhes permitem reconhecer: ${draft.description}? Por exemplo cor, marca, autocolantes, danos ou o que tinha dentro.`
          : `Que detalhes tem: ${draft.description}? Por exemplo cor, marca, autocolantes, danos ou o que tem dentro.`
      } ${privacyNote(draft.kind)}`;
  }
}

export function privacyNote(kind: Kind | undefined): string {
  return kind === 'found'
    ? 'Estes detalhes servem para confirmar, mais tarde, quem é o dono.'
    : 'Estes detalhes servem para confirmar, mais tarde, que o objeto é teu.';
}

export function summary(draft: Draft): string {
  const lines = [
    `Objeto: ${draft.description}`,
    `Local: ${draft.location}`,
    `Quando: ${draft.timeDescription}`,
    `Detalhes (privados): ${draft.details}`,
  ].join('\n');
  const another = 'Se quiseres registar outro objeto, é só dizer.';
  return draft.kind === 'found'
    ? `Obrigado! Registei o objeto encontrado:\n${lines}\nSe ainda o tiveres contigo, entrega-o na portaria. ${another}`
    : `Obrigado! Registei a tua perda:\n${lines}\n${another}`;
}
