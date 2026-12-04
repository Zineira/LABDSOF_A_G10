// Dados pessoais no texto escrito pela pessoa (US-15, T-13). As regras são as mesmas do
// worker (apps/worker/src/privacy/personal-data.ts): mudar nos dois.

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
