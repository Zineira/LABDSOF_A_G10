import { parseWhere } from './where.js';

describe('parseWhere', () => {
  it.each([
    ['B201', ['B201'], false],
    ['na sala b201 ou B202', ['B201', 'B202'], true],
    ['sala F-205', ['F205'], false],
    ['bar do edifício F', ['F'], true],
    ['bloco B', ['B'], true],
    ['perto da B201 no bloco B', ['B201'], false],
    ['biblioteca', ['biblioteca'], true],
    ['a 100 metros da entrada', ['a 100 metros da entrada'], true],
  ])('reads "%s"', (text, locations, approximate) => {
    expect(parseWhere(text)).toEqual({ locations, approximate });
  });
});
