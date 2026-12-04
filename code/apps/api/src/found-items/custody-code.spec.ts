import { CUSTODY_CODE_PATTERN, generateCustodyCode } from './custody-code.js';

describe('generateCustodyCode', () => {
  it('makes codes that are easy to copy by hand onto a label', () => {
    for (let i = 0; i < 200; i++) {
      expect(generateCustodyCode()).toMatch(CUSTODY_CODE_PATTERN);
    }
  });

  it('does not repeat in practice', () => {
    const codes = new Set(Array.from({ length: 1000 }, generateCustodyCode));
    expect(codes.size).toBe(1000);
  });
});
