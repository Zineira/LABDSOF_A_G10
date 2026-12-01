// Tudo o que vai para o modelo passa por aqui primeiro (US-15, T-05, T-06).

const REMOVED = '[removido]';

const PATTERNS: RegExp[] = [
  // Email
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu,
  // IBAN (PT50 0002 0123 ...)
  /\b[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]{4}){3,7}(?:[ -]?[A-Z0-9]{1,3})?\b/g,
  // Número do Cartão de Cidadão (12345678 9 ZZ1)
  /\b\d{8}\s?\d\s?[A-Z]{2}\d\b/g,
  // Telefone com indicativo (+351 912 345 678)
  /\+\d{1,3}[\s-]?\d{3}[\s-]?\d{3}[\s-]?\d{3,4}\b/g,
  // 9 ou mais algarismos seguidos, com ou sem espaços: telefone, NIF, cartões
  /\b\d(?:[\s-]?\d){8,}\b/g,
];

/** Troca emails, telefones, NIF, IBAN e números de documentos ou cartões por "[removido]". */
export function redactPersonalData(text: string): string {
  return PATTERNS.reduce(
    (result, pattern) => result.replace(pattern, REMOVED),
    text,
  );
}

export function containsPersonalData(text: string): boolean {
  return redactPersonalData(text) !== text;
}

/**
 * Texto da pessoa pronto para ir dentro de um bloco `"""`: sem dados pessoais e
 * sem forma de fechar o bloco e escrever instruções fora dele.
 */
export function asData(text: string): string {
  return redactPersonalData(text).replace(/"{3,}/g, '"');
}

const ASKS_FOR_PERSONAL_DATA =
  /\b(e-?mail|telefone|contacto|nif|morada|password|palavra-passe|pin|iban|nome completo|dados pessoais|n[uú]mero (?:de |do )?(?:cart[aã]o|documento|telefone|identifica[cç][aã]o|contribuinte))\b/i;

/** Uma pergunta gerada pelo modelo não pode pedir nem mostrar dados pessoais. */
export function isSafeQuestion(question: string): boolean {
  return (
    !ASKS_FOR_PERSONAL_DATA.test(question) && !containsPersonalData(question)
  );
}
