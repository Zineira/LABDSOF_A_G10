import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MatchingConsumer } from './matching.consumer.js';
import { MatchingService } from './matching.service.js';
import { InMemoryProjectionStore, PROJECTION_STORE } from './projection.js';
import { OllamaService } from '../ollama/ollama.service.js';
import { AiScorer } from './ai-scorer.js';
import { FallbackScorer, MATCH_SCORER, RuleScorer } from './scoring.js';

/**
 * Correspondência entre perdas e objetos encontrados. O `MatchingConsumer` liga-a ao
 * broker. Independente do assistente:
 * não importa nada de `chat/` e só expõe o `MatchingService`. Para trocar a
 * projeção em memória pela base de dados, basta outro `PROJECTION_STORE`. A pontuação
 * usa a IA (US-12.2) e, se ela falhar, as regras (US-13).
 */
@Module({
  providers: [
    MatchingService,
    MatchingConsumer,
    { provide: PROJECTION_STORE, useClass: InMemoryProjectionStore },
    {
      provide: MATCH_SCORER,
      inject: [ConfigService, OllamaService],
      useFactory: (config: ConfigService, ollama: OllamaService) => {
        const rules = new RuleScorer(
          Number(config.get('MATCH_WINDOW_DAYS', 14)),
        );
        // MATCH_AI=off desliga a IA na correspondência (modo degradado, EN-08).
        const ai =
          config.get('MATCH_AI', 'on') === 'off'
            ? undefined
            : new AiScorer(ollama, rules);
        return new FallbackScorer(rules, ai);
      },
    },
  ],
  exports: [MatchingService],
})
export class MatchingModule {}
