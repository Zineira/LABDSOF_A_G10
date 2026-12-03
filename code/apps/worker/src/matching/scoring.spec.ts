import { ProjectionEntry } from './projection.js';
import {
  FallbackScorer,
  MatchScorer,
  RuleScorer,
  scoreByRules,
  Score,
} from './scoring.js';

const lost: ProjectionEntry = {
  side: 'lost',
  id: 'l1',
  category: 'carregadores',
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
  locations: ['B201'],
  approximateLocation: false,
  dates: { from: '2026-11-30T19:00:00Z', to: '2026-11-30T19:00:00Z' },
};

describe('scoreByRules', () => {
  it('gives a high score to the same category, room, day and words', () => {
    const score = scoreByRules(lost, found, 14);

    expect(score.value).toBe(1);
    expect(score.origin).toBe('RULES');
    expect(score.explanation).toBe(
      'mesma categoria; mesmo local; mesmo dia; palavras em comum: carregador, branco',
    );
  });

  it('gives fewer points to the same building than to the same room', () => {
    const otherRoom = { ...found, locations: ['B105'] };
    expect(scoreByRules(lost, otherRoom, 14).value).toBeLessThan(
      scoreByRules(lost, found, 14).value,
    );
  });

  it('counts an approximate location less', () => {
    const approximate = { ...lost, approximateLocation: true };
    const score = scoreByRules(approximate, found, 14);

    expect(score.value).toBeLessThan(scoreByRules(lost, found, 14).value);
    expect(score.explanation).toContain('mesmo local (local aproximado)');
  });

  it('loses points as the dates move apart', () => {
    const later = {
      ...found,
      dates: { from: '2026-12-07T19:00:00Z', to: '2026-12-07T19:00:00Z' },
    };
    const score = scoreByRules(lost, later, 14);

    expect(score.value).toBeLessThan(1);
    expect(score.explanation).toContain('7 dia(s) de diferença');
  });

  it('ignores accents, case and common words', () => {
    const score = scoreByRules(
      { ...lost, description: 'Guarda-chuva PRETO com cabo' },
      { ...found, description: 'guarda chuva preto' },
      14,
    );
    expect(score.explanation).toContain(
      'palavras em comum: guarda, chuva, preto',
    );
  });
});

describe('FallbackScorer', () => {
  const aiScore: Score = {
    value: 0.9,
    origin: 'AI',
    version: 'qwen2.5:3b',
    explanation: 'mesmo objeto',
  };

  it('uses the AI when it answers', async () => {
    const ai: MatchScorer = { score: vi.fn().mockResolvedValue(aiScore) };
    const scorer = new FallbackScorer(new RuleScorer(14), ai);

    expect(await scorer.score(lost, found)).toBe(aiScore);
  });

  it('falls back to the rules, marked as such, when the AI fails', async () => {
    const ai: MatchScorer = {
      score: vi.fn().mockRejectedValue(new Error('down')),
    };
    const scorer = new FallbackScorer(new RuleScorer(14), ai);

    expect(await scorer.score(lost, found)).toMatchObject({ origin: 'RULES' });
  });

  it('uses only the rules when there is no AI', async () => {
    const scorer = new FallbackScorer(new RuleScorer(14));
    expect(await scorer.score(lost, found)).toMatchObject({ origin: 'RULES' });
  });
});
