import { Controller, Get } from '@nestjs/common';
import { OllamaService } from '../ollama/ollama.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly ollama: OllamaService) {}

  // Sempre 200: sem o modelo, o worker responde com perguntas fixas (modo degradado). O
  // `llm` só passa a `up` com o modelo na memória (#223).
  @Get()
  async check() {
    return {
      status: 'ok',
      llm: await this.ollama.status(),
      model: this.ollama.model,
    };
  }
}
