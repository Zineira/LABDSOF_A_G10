import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { ChatService } from './chat.service.js';
import { ChatMessageDto } from './dto/chat-message.dto.js';

@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post()
  @HttpCode(200)
  send(@Body() dto: ChatMessageDto, @CurrentUser() user: AuthUser) {
    return this.chat.send(dto, user);
  }
}
