import type { SuggestionValidated } from './suggestion-validated.js';

/** Tamanho máximo da descrição da perda no aviso (NFR-02). */
export const LOST_ITEM_MAX_LENGTH = 80;

/**
 * A descrição numa só linha, cortada com «…»: chega para reconhecer a perda e manda
 * menos texto livre para o fornecedor de email (NFR-02).
 */
function oneLine(description: string): string {
  const chars = Array.from(description.replace(/\s+/g, ' ').trim());
  return chars.length <= LOST_ITEM_MAX_LENGTH
    ? chars.join('')
    : `${chars
        .slice(0, LOST_ITEM_MAX_LENGTH - 1)
        .join('')
        .trimEnd()}…`;
}

/**
 * Texto do aviso de possível correspondência (US-17). Nunca leva detalhes do
 * objeto encontrado: só a descrição da perda, como a própria pessoa a registou e
 * reduzida a uma linha, para saber a que perda se refere (US-36), o balcão, o horário
 * e o código do caso (FB-01, T-19). O link abre o registo dessa perda, que só o dono vê.
 */
export function matchNotice(
  event: SuggestionValidated,
  appUrl: string,
  lostItem: string,
) {
  const { name, openingHours } = event.dropOffPoint;
  return {
    subject: 'Pode haver uma correspondência para o objeto que perdeste',
    body: [
      'Olá,',
      '',
      'Pode haver uma correspondência para um objeto que registaste como perdido:',
      '',
      `    ${oneLine(lostItem)}`,
      '',
      `Passa pelo balcão ${name} e mostra este código do caso:`,
      '',
      `    ${event.caseCode}`,
      '',
      `Horário do balcão: ${openingHours}`,
      '',
      'Leva também o teu cartão de estudante ou outro documento de identificação. No balcão, vão fazer-te algumas perguntas para confirmar que o objeto é teu.',
      '',
      `Podes acompanhar o teu registo em ${appUrl}/lost-items/${event.lostReportId}`,
      '',
      'O Perdidos e Achados nunca pede passwords nem pagamentos. Se receberes um pedido destes em nosso nome, ignora-o.',
    ].join('\n'),
  };
}
