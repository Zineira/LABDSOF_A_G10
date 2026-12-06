import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MatchingConsumer } from './matching.consumer.js';
import { MatchingService } from './matching.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PrismaProjectionStore } from './prisma-projection.store.js';
import { InMemoryProjectionStore, PROJECTION_STORE } from './projection.js';
import { OllamaService } from '../ollama/ollama.service.js';
import { AiScorer } from './ai-scorer.js';
import { FallbackScorer, MATCH_SCORER, RuleScorer } from './scoring.js';

/**
 * Correspondência entre perdas e objetos encontrados. O `MatchingConsumer` liga-a ao
 * broker. Independente do assistente:
 * não importa nada de `chat/` e só expõe o `MatchingService`. A projeção fica na base
 * de dados, no schema `matching` (EN-14); sem DATABASE_URL (testes, desenvolvimento
 * sem Postgres), fica em memória e perde-se ao reiniciar. A pontuação usa a IA
 * (US-12.2) e, se ela falhar, as regras (US-13).
 */
@Module({
  providers: [
    MatchingService,
    MatchingConsumer,
    {
      provide: PrismaService,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('DATABASE_URL');
        return url ? new PrismaService(url) : null;
      },
    },
    {
      provide: PROJECTION_STORE,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService | null) => {
        if (prisma) return new PrismaProjectionStore(prisma);
        new Logger('MatchingModule').warn(
          'Sem DATABASE_URL: a projeção fica em memória e perde-se ao reiniciar',
        );
        return new InMemoryProjectionStore();
      },
    },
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
