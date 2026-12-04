import { formatInterval, parseWhen } from './when.js';

// Sexta-feira, 4 de dezembro de 2026, 16:50 em Lisboa.
const NOW = new Date('2026-12-04T16:50:00.000Z');
const said = (text: string) => {
  const interval = parseWhen(text, NOW);
  return interval && formatInterval(interval);
};

describe('parseWhen', () => {
  it.each([
    ['ontem à tarde', '03/12/2026, entre as 12:00 e as 18:59'],
    ['hoje por volta das 10h', '04/12/2026, entre as 09:00 e as 11:00'],
    ['30/11 às 14h', '30/11/2026, entre as 13:00 e as 15:00'],
    ['dia 2 de manhã', '02/12/2026, entre as 08:00 e as 11:59'],
    ['na quarta-feira à noite', '02/12/2026, entre as 19:00 e as 23:59'],
    ['entre as 10h e as 12h30', '04/12/2026, entre as 10:00 e as 12:30'],
    ['esta manhã', '04/12/2026, entre as 08:00 e as 11:59'],
    ['3/12/2026', '03/12/2026, entre as 00:00 e as 23:59'],
  ])('understands "%s"', (text, expected) => {
    expect(said(text)).toBe(expected);
  });

  it('never ends after now', () => {
    expect(parseWhen('hoje', NOW)?.to).toBe(NOW.toISOString());
  });

  it('takes "não sei" as the last 7 days', () => {
    expect(said('não sei')).toBe(
      'entre 28/11/2026 às 00:00 e 04/12/2026 às 16:50',
    );
  });

  it.each(['amanhã', 'hoje à noite', 'quando calhou', '31/02'])(
    'does not understand "%s", in the future or invalid',
    (text) => {
      expect(parseWhen(text, NOW)).toBeUndefined();
    },
  );

  it('uses the Lisbon summer time', () => {
    expect(
      parseWhen('3/7 às 14h', new Date('2026-07-10T12:00:00.000Z')),
    ).toEqual({
      from: '2026-07-03T12:00:00.000Z',
      to: '2026-07-03T14:00:00.000Z',
    });
  });
});
