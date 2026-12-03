import { Controller, Get, Header, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { Space } from './spaces.client.js';
import { SpacesService } from './spaces.service.js';

@Controller('spaces')
export class SpacesController {
  constructor(private readonly spaces: SpacesService) {}

  /** Edifícios e salas para escolher o local da perda (US-30). */
  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Res({ passthrough: true }) res: Response): Promise<Space[]> {
    const { spaces, source } = await this.spaces.list();
    // Diz se a lista veio agora do catálogo ou da cache, para a demo de falhas.
    res.setHeader('X-Spaces-Source', source);
    return spaces;
  }
}
