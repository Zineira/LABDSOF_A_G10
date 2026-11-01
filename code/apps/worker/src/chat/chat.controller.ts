import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ChatService } from './chat.service.js';
import { ChatTurnDto } from './dto/chat-turn.dto.js';

@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post()
  @HttpCode(200)
  reply(@Body() dto: ChatTurnDto) {
    return this.chat.reply(dto.draft ?? {}, dto.message);
  }
}
