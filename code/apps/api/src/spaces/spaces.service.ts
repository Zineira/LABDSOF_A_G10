import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Space, SpacesClient } from './spaces.client.js';

export type SpacesResult = { spaces: Space[]; source: 'live' | 'cache' };

/**
 * Catálogo de espaços com cache (US-30). Os espaços quase nunca mudam, por isso:
 * - com a cache recente (SPACES_CACHE_TTL_MS), não chama o catálogo;
 * - se o catálogo falhar, usa a última resposta boa, mesmo antiga;
 * - sem nenhuma resposta boa, responde 503 e a web aceita o local em texto livre.
 */
@Injectable()
export class SpacesService {
  private readonly logger = new Logger(SpacesService.name);
  private readonly ttlMs: number;
  private cache?: { spaces: Space[]; at: number };

  constructor(
    private readonly client: SpacesClient,
    config: ConfigService,
  ) {
    this.ttlMs = Number(config.get('SPACES_CACHE_TTL_MS', 5 * 60_000));
  }

  async list(): Promise<SpacesResult> {
    if (this.cache && Date.now() - this.cache.at < this.ttlMs) {
      return { spaces: this.cache.spaces, source: 'cache' };
    }
    try {
      const spaces = await this.client.list();
      this.cache = { spaces, at: Date.now() };
      return { spaces, source: 'live' };
    } catch (error) {
      if (this.cache) {
        this.logger.warn(
          `Catálogo de espaços indisponível, a usar a cache: ${String(error)}`,
        );
        return { spaces: this.cache.spaces, source: 'cache' };
      }
      this.logger.warn(
        `Catálogo de espaços indisponível e sem cache: ${String(error)}`,
      );
      throw new ServiceUnavailableException('Catálogo de espaços indisponível');
    }
  }
}
