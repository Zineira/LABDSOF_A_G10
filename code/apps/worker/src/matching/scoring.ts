import { Logger } from '@nestjs/common';
import { building } from './candidates.js';
import { ProjectionEntry } from './projection.js';

/** Pontuação de um par, entre 0 e 1, com a explicação que o vigilante vê. */
export type Score = {
  value: number;
  origin: 'AI' | 'RULES';
  /** Versão das regras ou do modelo e do prompt (doc 11, proveniência). */
  version: string;
  explanation: string;
};

export interface MatchScorer {
  score(lost: ProjectionEntry, found: ProjectionEntry): Promise<Score>;
}

export const MATCH_SCORER = Symbol('MATCH_SCORER');

export const RULES_VERSION = 'rules-v1';

// Pesos de cada regra. São a baseline do EV-02: ao mudá-los, muda-se a versão.
const WEIGHTS = { category: 0.3, location: 0.25, dates: 0.2, words: 0.25 };

const DAY_MS = 24 * 60 * 60 * 1000;

// Palavras que não distinguem objetos.
const STOPWORDS = new Set(
  'com sem uma uns umas dos das num numa que meu minha meus minhas para por pelo pela tem muito pouco este esta esse essa mais menos'.split(
    ' ',
  ),
);

function words(text: string): Set<string> {
  const normalized = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
  return new Set(
    (normalized.match(/[\p{L}\p{N}]+/gu) ?? []).filter(
      (word) => word.length >= 3 && !STOPWORDS.has(word),
    ),
  );
}

function categoryScore(lost: ProjectionEntry, found: ProjectionEntry) {
  if (!lost.category || !found.category) {
    return { value: 0.5, note: 'categoria por confirmar' };
  }
  return { value: 1, note: 'mesma categoria' };
}

/** Mesma sala vale mais do que o mesmo edifício. Um local aproximado conta menos. */
function locationScore(lost: ProjectionEntry, found: ProjectionEntry) {
  const sameRoom = lost.locations.some((place) =>
    found.locations.some(
      (other) => place.trim().toUpperCase() === other.trim().toUpperCase(),
    ),
  );
  const lostBuildings = lost.locations.map(building).filter(Boolean);
  const sameBuilding = found.locations
    .map(building)
    .some((b) => b && lostBuildings.includes(b));

  let value = 0.3;
  let note = 'local desconhecido';
  if (sameRoom) {
    value = 1;
    note = 'mesmo local';
  } else if (sameBuilding) {
    value = 0.7;
    note = 'mesmo edifício';
  }
  if (lost.approximateLocation || found.approximateLocation) {
    value *= 0.5;
    note += ' (local aproximado)';
  }
  return { value, note };
}

/** Quanto mais perto no tempo, mais pontos; a zero ao fim da janela. */
function datesScore(
  lost: ProjectionEntry,
  found: ProjectionEntry,
  windowDays: number,
) {
  const gap = Math.max(
    0,
    Date.parse(found.dates.from) - Date.parse(lost.dates.to),
    Date.parse(lost.dates.from) - Date.parse(found.dates.to),
  );
  const days = Math.round(gap / DAY_MS);
  return {
    value: Math.max(0, 1 - gap / (windowDays * DAY_MS)),
    note: days === 0 ? 'mesmo dia' : `${days} dia(s) de diferença`,
  };
}

/** Palavras em comum nas descrições, em relação à descrição mais curta. */
function wordsScore(lost: ProjectionEntry, found: ProjectionEntry) {
  const a = words(lost.description);
  const b = words(found.description);
  const common = [...a].filter((word) => b.has(word));
  const smaller = Math.min(a.size, b.size);
  return {
    value: smaller === 0 ? 0 : common.length / smaller,
    note:
      common.length > 0
        ? `palavras em comum: ${common.join(', ')}`
        : 'sem palavras em comum',
  };
}

/** Correspondência por regras: baseline da avaliação e fallback quando a IA falha (US-13). */
export function scoreByRules(
  lost: ProjectionEntry,
  found: ProjectionEntry,
  windowDays: number,
): Score {
  const parts = {
    category: categoryScore(lost, found),
    location: locationScore(lost, found),
    dates: datesScore(lost, found, windowDays),
    words: wordsScore(lost, found),
  };
  const value = (Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]).reduce(
    (total, key) => total + WEIGHTS[key] * parts[key].value,
    0,
  );
  return {
    value: Math.round(value * 100) / 100,
    origin: 'RULES',
    version: RULES_VERSION,
    explanation: Object.values(parts)
      .map((part) => part.note)
      .join('; '),
  };
}

export class RuleScorer implements MatchScorer {
  constructor(private readonly windowDays: number) {}

  async score(lost: ProjectionEntry, found: ProjectionEntry): Promise<Score> {
    return scoreByRules(lost, found, this.windowDays);
  }
}

/**
 * Tenta a IA e, se ela falhar, usa as regras. A origem fica marcada, para a
 * interface mostrar "sugestões sem IA" (US-13). Sem IA configurada, usa só as regras.
 */
export class FallbackScorer implements MatchScorer {
  private readonly logger = new Logger(FallbackScorer.name);

  constructor(
    private readonly rules: MatchScorer,
    private readonly ai?: MatchScorer,
  ) {}

  async score(lost: ProjectionEntry, found: ProjectionEntry): Promise<Score> {
    if (this.ai) {
      try {
        return await this.ai.score(lost, found);
      } catch (error) {
        this.logger.warn(`Pontuação sem IA: ${String(error)}`);
      }
    }
    return this.rules.score(lost, found);
  }
}
