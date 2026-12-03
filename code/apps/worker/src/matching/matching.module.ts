import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MatchingConsumer } from './matching.consumer.js';
import { MatchingService } from './matching.service.js';
import { InMemoryProjectionStore, PROJECTION_STORE } from './projection.js';
import { FallbackScorer, MATCH_SCORER, RuleScorer } from './scoring.js';

/**
 * Correspondência entre perdas e objetos encontrados. O `MatchingConsumer` liga-a ao
 * broker. Independente do assistente:
 * não importa nada de `chat/` e só expõe o `MatchingService`. Para trocar a
 * projeção em memória pela base de dados, basta outro `PROJECTION_STORE`; para
 * juntar a IA (US-12.2), passa-se o segundo argumento ao `FallbackScorer`.
 */
@Module({
  providers: [
    MatchingService,
    MatchingConsumer,
    { provide: PROJECTION_STORE, useClass: InMemoryProjectionStore },
    {
      provide: MATCH_SCORER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new FallbackScorer(
          new RuleScorer(Number(config.get('MATCH_WINDOW_DAYS', 14))),
        ),
    },
  ],
  exports: [MatchingService],
})
export class MatchingModule {}
