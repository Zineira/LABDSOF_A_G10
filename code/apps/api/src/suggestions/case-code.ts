import { randomInt } from 'node:crypto';

// Sem 0/O, 1/I/L, como o código de custódia: a pessoa lê-o do email e diz-o no balcão.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * Código do caso, gerado quando o vigilante valida uma sugestão (US-14), por exemplo
 * `CASO-7KQ4MZ`. Vai no aviso ao dono (US-17) e é por ele que o balcão abre o caso (US-20).
 * O prefixo distingue-o do código de custódia (`OBJ-`), que está na etiqueta do objeto.
 */
export function generateCaseCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `CASO-${code}`;
}

export const CASE_CODE_PATTERN = /^CASO-[A-HJKMNP-Z2-9]{6}$/;
