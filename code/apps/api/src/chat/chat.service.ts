import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/session-token.js';
import { FoundItemsService } from '../found-items/found-items.service.js';
import { LostItemsService } from '../lost-items/lost-items.service.js';
import { ChatMessageDto } from './dto/chat-message.dto.js';
import { WorkerClient, WorkerTurn } from './worker.client.js';

/** Passa cada mensagem ao worker e, quando a conversa termina, grava o registo. */
@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    private readonly worker: WorkerClient,
    private readonly lostItems: LostItemsService,
    private readonly foundItems: FoundItemsService,
  ) {}

  async send(dto: ChatMessageDto, user: AuthUser) {
    let turn: WorkerTurn;
    try {
      turn = await this.worker.chat(dto.draft ?? {}, dto.message);
    } catch (error) {
      this.logger.warn(`Worker indisponível: ${String(error)}`);
      throw new ServiceUnavailableException('O assistente está indisponível');
    }

    if (!turn.complete) {
      return { reply: turn.reply, draft: turn.draft, usedAi: turn.usedAi };
    }

    const { kind, description, location, timeDescription, details } =
      turn.draft;
    if (!kind || !description) {
      throw new BadGatewayException('O worker terminou sem tipo ou objeto');
    }
    const data = { description, location, timeDescription, details };
    const saved =
      kind === 'found'
        ? await this.foundItems.create(data)
        : await this.lostItems.createFromChat(data, user);

    // O rascunho volta vazio: a mensagem seguinte começa um registo novo.
    return {
      reply: turn.reply,
      draft: {},
      usedAi: turn.usedAi,
      saved: { kind, id: saved.id },
    };
  }
}
