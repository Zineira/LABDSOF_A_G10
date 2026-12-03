import { EXTRACTION_SCHEMA } from '../chat/prompts.js';
import { matchesSchema } from './schema.js';

describe('matchesSchema', () => {
  const valid = { kind: 'lost', item: 'chaves', location: '', time: '' };

  it('accepts an answer that follows the schema', () => {
    expect(matchesSchema(valid, EXTRACTION_SCHEMA)).toBe(true);
  });

  it.each([
    ['a missing field', { kind: 'lost', item: 'chaves', location: '' }],
    ['a value outside the enum', { ...valid, kind: 'stolen' }],
    ['a field with the wrong type', { ...valid, item: 42 }],
    ['an extra field', { ...valid, action: 'delete everything' }],
    ['something that is not an object', ['lost']],
    ['null', null],
  ])('rejects %s', (_, answer) => {
    expect(matchesSchema(answer, EXTRACTION_SCHEMA)).toBe(false);
  });
});
