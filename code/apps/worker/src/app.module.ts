import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { ChatModule } from './chat/chat.module.js';
import { EventsModule } from './events/events.module.js';
import { HealthController } from './health/health.controller.js';
import { LoggingModule } from './logging/logging.module.js';
import { MatchingModule } from './matching/matching.module.js';
import { OllamaModule } from './ollama/ollama.module.js';

@Module({
  imports: [
    // Fora do Docker, as variáveis vêm do .env da pasta code/.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '../../.env' }),
    LoggingModule,
    EventsModule,
    OllamaModule,
    ChatModule,
    MatchingModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
export class AppModule {}
