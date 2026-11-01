import { Module } from '@nestjs/common';
import { FoundItemsModule } from '../found-items/found-items.module.js';
import { LostItemsModule } from '../lost-items/lost-items.module.js';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { WorkerClient } from './worker.client.js';

@Module({
  imports: [LostItemsModule, FoundItemsModule],
  controllers: [ChatController],
  providers: [ChatService, WorkerClient],
})
export class ChatModule {}
