import { DateRange } from './events.js';
import { ProjectionEntry } from './projection.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Edifício de um código de espaço do ISEP: as letras iniciais ("B201" → "B").
 * Texto livre como "biblioteca" não tem edifício conhecido.
 */
export function building(location: string): string | undefined {
  return /^\s*([A-Za-z]{1,2})\d/.exec(location)?.[1].toUpperCase();
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();
}

/** Se um dos lados não tem categoria, a categoria não exclui ninguém. */
export function sameCategory(a?: string, b?: string): boolean {
  return !a || !b || normalize(a) === normalize(b);
}

/**
 * Os intervalos de datas tocam-se, com uma folga de `windowDays` para cada lado:
 * um objeto pode ser entregue dias depois de ser perdido.
 */
export function datesOverlap(
  a: DateRange,
  b: DateRange,
  windowDays: number,
): boolean {
  const slack = windowDays * DAY_MS;
  return (
    Date.parse(a.from) - slack <= Date.parse(b.to) &&
    Date.parse(b.from) - slack <= Date.parse(a.to)
  );
}

/**
 * O local só exclui quando os dois lados dizem o edifício com certeza e os
 * edifícios são diferentes. Um local aproximado, em texto livre ou em falta não
 * exclui: pesa menos na pontuação (US-13), mas não tira o candidato.
 */
export function nearbyLocation(
  lost: ProjectionEntry,
  found: ProjectionEntry,
): boolean {
  if (lost.approximateLocation || found.approximateLocation) {
    return true;
  }
  const lostBuildings = lost.locations.map(building);
  const foundBuildings = found.locations.map(building);
  if (
    lostBuildings.length === 0 ||
    foundBuildings.length === 0 ||
    lostBuildings.some((b) => !b) ||
    foundBuildings.some((b) => !b)
  ) {
    return true;
  }
  return lostBuildings.some((b) => foundBuildings.includes(b));
}

export function isCandidate(
  lost: ProjectionEntry,
  found: ProjectionEntry,
  windowDays: number,
): boolean {
  return (
    sameCategory(lost.category, found.category) &&
    datesOverlap(lost.dates, found.dates, windowDays) &&
    nearbyLocation(lost, found)
  );
}
