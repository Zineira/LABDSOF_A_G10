import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ChatLimiter } from '../abuse/chat-limiter.js';
import { CurrentUser } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { ChatService } from './chat.service.js';
import { ChatMessageDto } from './dto/chat-message.dto.js';

@Controller('chat')
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly limiter: ChatLimiter,
  ) {}

  @Post()
  @HttpCode(200)
  send(@Body() dto: ChatMessageDto, @CurrentUser() user: AuthUser) {
    return this.limiter.run(user.id, () => this.chat.send(dto, user));
  }
}
