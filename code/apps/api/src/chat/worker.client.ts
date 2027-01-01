import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CORRELATION_HEADER,
  getCorrelationId,
} from '../logging/correlation.js';
import { ChatDraftDto } from './dto/chat-message.dto.js';

export type WorkerTurn = {
  reply: string;
  draft: ChatDraftDto;
  complete: boolean;
  usedAi: boolean;
  /** Tentou-se usar o modelo e não respondeu (#223). */
  aiFailed?: true;
  /** Numa perda confirmada: o local e a hora como o formulário os dá (US-05). */
  report?: {
    locations: string[];
    approximateLocation: boolean;
    lostFrom: string;
    lostTo: string;
  };
};

/** Cliente HTTP do worker, o serviço que conduz a conversa com o modelo de linguagem. */
@Injectable()
export class WorkerClient {
  private readonly url: string;

  constructor(config: ConfigService) {
    this.url = config.get('WORKER_URL', 'http://localhost:3002');
  }

  async chat(draft: ChatDraftDto, message: string): Promise<WorkerTurn> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    // O worker continua o mesmo pedido: os logs dos dois ligam-se pelo ID (EN-05).
    const correlationId = getCorrelationId();
    if (correlationId) {
      headers[CORRELATION_HEADER] = correlationId;
    }

    const res = await fetch(`${this.url}/chat`, {
      method: 'POST',
      headers,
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
