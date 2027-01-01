import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/session-token.js';
import { FoundItemsService } from '../found-items/found-items.service.js';
import { LostItemsService } from '../lost-items/lost-items.service.js';
import { ChatMessageDto } from './dto/chat-message.dto.js';
import { WorkerClient, WorkerTurn } from './worker.client.js';

/**
 * Passa cada mensagem ao worker e, quando a pessoa confirma o resumo, grava o registo.
 * Uma perda grava-se como no formulário, e entra na correspondência (US-05).
 */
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
      return {
        reply: turn.reply,
        draft: turn.draft,
        usedAi: turn.usedAi,
        ...(turn.aiFailed && { aiFailed: turn.aiFailed }),
      };
    }

    const { kind, description, location, timeDescription, details } =
      turn.draft;
    if (!kind || !description) {
      throw new BadGatewayException('O worker terminou sem tipo ou objeto');
    }
    const saved =
      kind === 'found'
        ? await this.foundItems.create({
            description,
            location,
            timeDescription,
            details,
          })
        : await this.saveLost(turn, user);

    // O rascunho volta vazio: a mensagem seguinte começa um registo novo.
    return {
      reply: turn.reply,
      draft: {},
      usedAi: turn.usedAi,
      saved: { kind, id: saved.id },
    };
  }

  /** A perda com os mesmos campos e validações do formulário (US-31). */
  private async saveLost(turn: WorkerTurn, user: AuthUser) {
    const { description, location, timeDescription, details } = turn.draft;
    if (!turn.report || !description) {
      throw new BadGatewayException(
        'O worker terminou a perda sem local ou hora',
      );
    }
    try {
      return await this.lostItems.create(
        { description, details, ...turn.report },
        user,
        { location, timeDescription },
      );
    } catch (error) {
      // O que o worker deu não passa nas regras do formulário: o erro é dele, não de quem escreve.
      if (error instanceof BadRequestException) {
        throw new BadGatewayException(
          'O worker deu um local ou uma hora inválidos',
        );
      }
      throw error;
    }
  }
}
