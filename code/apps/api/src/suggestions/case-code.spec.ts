import { generateCaseCode, CASE_CODE_PATTERN } from './case-code.js';
import { CUSTODY_CODE_PATTERN } from '../found-items/custody-code.js';

describe('case code (US-14)', () => {
  it('has the CASO- prefix and only unambiguous characters', () => {
    for (let i = 0; i < 200; i++) {
      expect(generateCaseCode()).toMatch(CASE_CODE_PATTERN);
    }
  });

  it('can never be mistaken for a custody code', () => {
    expect(generateCaseCode()).not.toMatch(CUSTODY_CODE_PATTERN);
  });
});
