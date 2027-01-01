export const KINDS = ['lost', 'found'] as const;
export type Kind = (typeof KINDS)[number];

// Ordem pela qual o assistente pergunta. Os nomes são os mesmos dos registos na API.
export const FIELDS = [
  'kind',
  'description',
  'location',
  'timeDescription',
  'details',
] as const;
export type Field = (typeof FIELDS)[number];

/** O que o assistente pode estar a perguntar: um campo ou a confirmação do resumo (US-05). */
export const ASKING = [...FIELDS, 'confirm'] as const;
export type Asking = (typeof ASKING)[number];

/** O que já se sabe do objeto. Viaja entre a web e o worker a cada mensagem. */
export type Draft = {
  kind?: Kind;
  description?: string;
  location?: string;
  timeDescription?: string;
  details?: string;
  /** A última pergunta feita: um campo ou a confirmação do resumo. */
  asking?: Asking;
};

/** Os campos que a api grava numa perda, os mesmos do formulário (US-31). */
export type LostReportFields = {
  locations: string[];
  approximateLocation: boolean;
  lostFrom: string;
  lostTo: string;
};

export type Turn = {
  reply: string;
  draft: Draft;
  /** A pessoa confirmou o resumo: a API pode gravar o registo. */
  complete: boolean;
  /** Numa perda confirmada: o local e a hora como o formulário os dá. */
  report?: LostReportFields;
  /** O modelo de linguagem foi usado nesta mensagem. */
  usedAi: boolean;
  /** Tentou-se usar o modelo e não respondeu. Sem isto e sem `usedAi`, não foi preciso. */
  aiFailed?: true;
};

export const MAX_FIELD_LENGTH = 500;

/** Perdi / encontrei, só quando a mensagem não deixa dúvidas. */
export function detectKind(message: string): Kind | undefined {
  // «Não perdi nada» não é uma perda, e em «perdi-o e não o encontrei» só a perda conta.
  message = message.replace(/\bn[ãa]o (?:[oa]s? )?(?:perdi|encontrei)\b/gi, '');
  const lost = /\b(perdi|perdeu|perdido|perdida|esqueci)\b/i.test(message);
  // Sem "achei": em PT-PT também quer dizer "pensei".
  const found = /\b(encontrei|encontrado|encontrada)\b/i.test(message);
  if (lost === found) {
    return undefined;
  }
  return lost ? 'lost' : 'found';
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

const PLACEHOLDERS = new Set([
  'unknown',
  'null',
  'none',
  'n/a',
  'desconhecido',
  'nao especificado',
  'nao mencionado',
  'nada',
]);

/**
 * Aceita um valor sugerido pelo modelo só se vier da própria mensagem: todas as
 * palavras com 3 ou mais letras (ou, se não houver, todas) têm de lá aparecer.
 * Evita que o modelo invente.
 */
export function grounded(value: unknown, message: string): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim().slice(0, MAX_FIELD_LENGTH);
  const normalizedValue = normalize(trimmed);
  if (!normalizedValue || PLACEHOLDERS.has(normalizedValue)) {
    return undefined;
  }
  const normalizedMessage = normalize(message);
  const words = normalizedValue.match(/[\p{L}\p{N}]+/gu) ?? [];
  const significant = words.filter((word) => word.length >= 3);
  const required = significant.length > 0 ? significant : words;
  return required.length > 0 &&
    required.every((word) => normalizedMessage.includes(word))
    ? trimmed
    : undefined;
}

type TextField = 'description' | 'location' | 'timeDescription';

/**
 * Valores do modelo que podem entrar no rascunho. A resposta à pergunta feita
 * tem prioridade e o mesmo texto não preenche dois campos.
 */
export function groundedFields(
  values: Record<TextField, unknown>,
  message: string,
  asking: Field | undefined,
): Partial<Record<TextField, string>> {
  const fields: TextField[] = ['description', 'location', 'timeDescription'];
  fields.sort((a, b) => Number(b === asking) - Number(a === asking));

  const result: Partial<Record<TextField, string>> = {};
  const taken: string[] = [];
  for (const field of fields) {
    const value = grounded(values[field], message);
    if (!value) {
      continue;
    }
    const normalizedValue = normalize(value);
    if (
      taken.some(
        (other) =>
          other.includes(normalizedValue) || normalizedValue.includes(other),
      )
    ) {
      continue;
    }
    taken.push(normalizedValue);
    result[field] = value;
  }
  return result;
}
