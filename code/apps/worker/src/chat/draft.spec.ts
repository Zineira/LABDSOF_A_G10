import { detectKind, grounded, groundedFields } from './draft.js';

describe('detectKind', () => {
  it('recognises lost and found objects', () => {
    expect(detectKind('Perdi a minha mochila')).toBe('lost');
    expect(detectKind('encontrei umas chaves')).toBe('found');
  });

  it('stays undefined when the message is ambiguous or says nothing', () => {
    expect(detectKind('encontrei um telemóvel perdido')).toBeUndefined();
    expect(detectKind('olá')).toBeUndefined();
  });
});

describe('grounded', () => {
  it('accepts a value taken from the message, ignoring accents and case', () => {
    expect(grounded('Biblioteca', 'acho que foi na biblioteca')).toBe('Biblioteca');
    expect(grounded('ontem à tarde', 'foi ontem a tarde')).toBe('ontem à tarde');
  });

  it('rejects values the model invented or left as placeholders', () => {
    expect(grounded('casa de banho', 'perdi as chaves de casa')).toBeUndefined();
    expect(grounded('desconhecido', 'olá')).toBeUndefined();
    expect(grounded('', 'olá')).toBeUndefined();
    expect(grounded(42, 'olá')).toBeUndefined();
  });
});

describe('groundedFields', () => {
  it('does not use the same text for two fields, preferring the question asked', () => {
    const message = 'estava no bar do edifício F';
    expect(
      groundedFields(
        { description: '', location: 'bar do edifício F', timeDescription: message },
        message,
        'location',
      ),
    ).toEqual({ location: 'bar do edifício F' });
  });
});
