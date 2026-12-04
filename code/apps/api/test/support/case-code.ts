import { randomInt } from 'node:crypto';

// O formato do código do caso da F4 (#199): `CASO-` e 6 caracteres, sem 0/O nem 1/I/L.
// Quando o #199 estiver na `main`, os testes podem usar o `generateCaseCode` da F4.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Um código do caso novo, no formato da F4, para o stub das sugestões validadas. */
export function newCaseCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `CASO-${code}`;
}
