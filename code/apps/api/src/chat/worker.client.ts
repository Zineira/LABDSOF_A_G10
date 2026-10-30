import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatDraftDto } from './dto/chat-message.dto.js';

export type WorkerTurn = {
  reply: string;
  draft: ChatDraftDto;
  complete: boolean;
  usedAi: boolean;
};

/** Cliente HTTP do worker, o serviço que conduz a conversa com o modelo de linguagem. */
@Injectable()
export class WorkerClient {
  private readonly url: string;

  constructor(config: ConfigService) {
    this.url = config.get('WORKER_URL', 'http://localhost:3002');
  }

  async chat(draft: ChatDraftDto, message: string): Promise<WorkerTurn> {
    const res = await fetch(`${this.url}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ draft, message }),
      // O worker pode chamar o modelo duas vezes por mensagem.
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) {
      throw new Error(`Worker respondeu ${res.status}`);
    }
    return res.json() as Promise<WorkerTurn>;
  }
}
