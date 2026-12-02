import {
  building,
  datesOverlap,
  isCandidate,
  nearbyLocation,
  sameCategory,
} from './candidates.js';
import { ProjectionEntry } from './projection.js';

const lost: ProjectionEntry = {
  side: 'lost',
  id: 'l1',
  category: 'Carregadores',
  description: 'carregador branco',
  locations: ['B201'],
  approximateLocation: false,
  dates: { from: '2026-11-30T12:00:00Z', to: '2026-11-30T18:00:00Z' },
};

const found: ProjectionEntry = {
  side: 'found',
  id: 'f1',
  category: 'carregadores',
  description: 'carregador branco com autocolante azul',
  locations: ['B105'],
  approximateLocation: false,
  dates: { from: '2026-12-01T09:00:00Z', to: '2026-12-01T09:00:00Z' },
};

describe('building', () => {
  it('reads the building from an ISEP space code', () => {
    expect(building('B201')).toBe('B');
    expect(building('h104')).toBe('H');
  });

  it('has no building for free text', () => {
    expect(building('biblioteca')).toBeUndefined();
  });
});

describe('sameCategory', () => {
  it('ignores case and accents, and does not exclude when a side has no category', () => {
    expect(sameCategory('Garrafas', 'garrafas')).toBe(true);
    expect(sameCategory(undefined, 'garrafas')).toBe(true);
    expect(sameCategory('chaves', 'garrafas')).toBe(false);
  });
});

describe('datesOverlap', () => {
  const range = (from: string, to = from) => ({ from, to });

  it('accepts an item handed in some days after the loss', () => {
    expect(datesOverlap(range('2026-11-20'), range('2026-11-30'), 14)).toBe(
      true,
    );
  });

  it('rejects dates further apart than the window', () => {
    expect(datesOverlap(range('2026-10-01'), range('2026-11-30'), 14)).toBe(
      false,
    );
  });
});

describe('nearbyLocation', () => {
  it('excludes only when both sides are sure of different buildings', () => {
    expect(nearbyLocation(lost, found)).toBe(true);
    expect(nearbyLocation(lost, { ...found, locations: ['H104'] })).toBe(false);
  });

  it('does not exclude an approximate, free-text or missing location', () => {
    const h104 = { ...found, locations: ['H104'] };
    expect(nearbyLocation({ ...lost, approximateLocation: true }, h104)).toBe(
      true,
    );
    expect(nearbyLocation({ ...lost, locations: ['biblioteca'] }, h104)).toBe(
      true,
    );
    expect(nearbyLocation(lost, { ...found, locations: [] })).toBe(true);
  });
});

describe('isCandidate', () => {
  it('needs the same category, nearby dates and a compatible place', () => {
    expect(isCandidate(lost, found, 14)).toBe(true);
    expect(isCandidate(lost, { ...found, category: 'chaves' }, 14)).toBe(false);
  });
});
