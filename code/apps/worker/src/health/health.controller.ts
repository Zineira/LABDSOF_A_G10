import { Controller, Get } from '@nestjs/common';
import { OllamaService } from '../ollama/ollama.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly ollama: OllamaService) {}

  // Sem o modelo, o worker continua a responder com perguntas fixas (modo degradado).
  @Get()
  async check() {
    const ready = await this.ollama.isReady();
    return { status: 'ok', llm: ready ? 'up' : 'down', model: this.ollama.model };
  }
}
