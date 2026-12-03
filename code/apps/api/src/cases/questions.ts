import type { FoundItemForGuard } from '../found-items/found-items.service.js';

type PrivateDetails = FoundItemForGuard['privateDetails'];

const BY_DETAIL: [keyof PrivateDetails, string][] = [
  ['marks', 'Tem alguma marca, autocolante ou risco? Descreva-o.'],
  ['contents', 'O que tinha dentro?'],
  ['serialNumber', 'Sabe o número de série ou outro código do objeto?'],
];

const GENERIC =
  'Descreva o objeto com pormenor: o que tem de diferente de outros iguais?';

/**
 * Perguntas para o vigilante fazer de viva voz no balcão (US-20, balcao.md): uma por
 * cada detalhe privado preenchido, ou uma genérica se não houver nenhum. O vigilante
 * compara a resposta com o detalhe, que só ele vê. São fixas: nunca usam o modelo
 * (regra 6, US-15) e nunca levam a resposta.
 */
export function suggestedQuestions(details: PrivateDetails): string[] {
  const questions = BY_DETAIL.filter(([detail]) => details[detail]).map(
    ([, question]) => question,
  );
  return questions.length > 0 ? questions : [GENERIC];
}
