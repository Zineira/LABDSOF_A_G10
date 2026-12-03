import type { SuggestionValidated } from './suggestion-validated.js';

/**
 * Texto do aviso de possível correspondência (US-17). Nunca leva detalhes do
 * objeto, nem a descrição da perda: só o balcão, o horário e o código do caso
 * (FB-01, T-19).
 */
export function matchNotice(event: SuggestionValidated, appUrl: string) {
  const { name, openingHours } = event.dropOffPoint;
  return {
    subject: 'Pode haver uma correspondência para o objeto que perdeste',
    body: [
      'Olá,',
      '',
      'Pode haver uma correspondência para um objeto que registaste como perdido.',
      '',
      `Passa pelo balcão ${name} (${openingHours}) e mostra este código do caso:`,
      '',
      `    ${event.caseCode}`,
      '',
      'Leva também o teu cartão de estudante ou outro documento de identificação. No balcão, vão fazer-te algumas perguntas para confirmar que o objeto é teu.',
      '',
      `Podes acompanhar o teu registo em ${appUrl}`,
      '',
      'O Perdidos e Achados nunca pede passwords nem pagamentos. Se receberes um pedido destes em nosso nome, ignora-o.',
    ].join('\n'),
  };
}
