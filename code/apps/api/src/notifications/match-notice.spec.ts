import { createEvent } from '../events/event.js';
import { LOST_ITEM_MAX_LENGTH, matchNotice } from './match-notice.js';
import type { SuggestionValidated } from './suggestion-validated.js';

const event = createEvent<SuggestionValidated>({
  type: 'SuggestionValidated',
  suggestionId: 's-1',
  lostReportId: 'l-1',
  foundItemId: 'f-1',
  caseCode: 'K7Q-4MZ',
  dropOffPoint: { name: 'Portaria H', openingHours: 'dias úteis, 8h–20h' },
});

describe('matchNotice', () => {
  const { subject, body } = matchNotice(
    event,
    'https://lostfound.example',
    'Garrafa de água azul',
  );

  it('says where and when to go and gives the case code', () => {
    expect(body).toContain('Portaria H');
    expect(body).toContain('dias úteis, 8h–20h');
    expect(body).toContain('K7Q-4MZ');
  });

  it('says which lost report it is about and links to it', () => {
    expect(body).toContain('Garrafa de água azul');
    expect(body).toContain('https://lostfound.example/lost-items/l-1');
  });

  it('cuts a long description to one line of at most 80 characters', () => {
    const long = `Mochila preta\ncom ${'autocolantes '.repeat(20)}`;
    const notice = matchNotice(event, 'https://lostfound.example', long);
    const line = notice.body
      .split('\n')
      .find((l) => l.includes('Mochila preta'))!
      .trim();

    expect(line.startsWith('Mochila preta com autocolantes')).toBe(true);
    expect(line.endsWith('…')).toBe(true);
    expect(Array.from(line).length).toBeLessThanOrEqual(LOST_ITEM_MAX_LENGTH);
  });

  it('does not nest parentheses when the opening hours have them', () => {
    const notice = matchNotice(
      createEvent<SuggestionValidated>({
        ...event,
        dropOffPoint: {
          name: 'Bloco B',
          openingHours: 'Dias úteis, 9h00–18h00 (a confirmar)',
        },
      }),
      'https://lostfound.example',
      'Garrafa de água azul',
    );
    expect(notice.body).not.toMatch(/\([^)]*\(/);
    expect(notice.body).toContain('Dias úteis, 9h00–18h00 (a confirmar)');
  });

  it('warns that the platform never asks for passwords or payments', () => {
    expect(body).toMatch(/nunca pede passwords nem pagamentos/);
  });

  it('has no ids that would let anyone look up the object', () => {
    for (const id of ['s-1', 'f-1']) {
      expect(subject).not.toContain(id);
      expect(body).not.toContain(id);
    }
  });
});
