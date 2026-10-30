import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ChatService } from './chat.service.js';
import { ChatMessageDto } from './dto/chat-message.dto.js';

@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post()
  @HttpCode(200)
  send(@Body() dto: ChatMessageDto) {
    return this.chat.send(dto);
  }
}
