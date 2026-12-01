import { Module } from '@nestjs/common';
import { MatchingService } from './matching.service.js';
import { InMemoryProjectionStore, PROJECTION_STORE } from './projection.js';

/**
 * Correspondência entre perdas e objetos encontrados. Independente do assistente:
 * não importa nada de `chat/` e só expõe o `MatchingService`. Para trocar a
 * projeção em memória pela base de dados, basta outro `PROJECTION_STORE`.
 */
@Module({
  providers: [
    MatchingService,
    { provide: PROJECTION_STORE, useClass: InMemoryProjectionStore },
  ],
  exports: [MatchingService],
})
export class MatchingModule {}
