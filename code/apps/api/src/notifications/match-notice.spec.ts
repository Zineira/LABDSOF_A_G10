import { createEvent } from '../events/event.js';
import { matchNotice } from './match-notice.js';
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
  const { subject, body } = matchNotice(event, 'https://lostfound.example');

  it('says where and when to go and gives the case code', () => {
    expect(body).toContain('Portaria H');
    expect(body).toContain('dias úteis, 8h–20h');
    expect(body).toContain('K7Q-4MZ');
    expect(body).toContain('https://lostfound.example');
  });

  it('warns that the platform never asks for passwords or payments', () => {
    expect(body).toMatch(/nunca pede passwords nem pagamentos/);
  });

  it('has no ids that would let anyone look up the object', () => {
    for (const id of ['s-1', 'l-1', 'f-1']) {
      expect(subject).not.toContain(id);
      expect(body).not.toContain(id);
    }
  });
});
