import { randomInt } from 'node:crypto';

// Sem 0/O, 1/I/L: o código é lido e escrito à mão numa etiqueta.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * Código de custódia para etiquetar o objeto (US-08), por exemplo `OBJ-K7Q4MZ`.
 * O prefixo distingue-o do código do caso que vai no aviso (F4). Com 31^6 (cerca
 * de 900 milhões) combinações, uma colisão é rara; o serviço tenta outra vez se houver.
 */
export function generateCustodyCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `OBJ-${code}`;
}

export const CUSTODY_CODE_PATTERN = /^OBJ-[A-HJKMNP-Z2-9]{6}$/;
