import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { AbuseModule } from './abuse/abuse.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CasesModule } from './cases/cases.module.js';
import { ChatModule } from './chat/chat.module.js';
import { EventsModule } from './events/events.module.js';
import { FoundItemsModule } from './found-items/found-items.module.js';
import { HealthController } from './health/health.controller.js';
import { LostCancellationModule } from './lost-cancellation/lost-cancellation.module.js';
import { LostItemsModule } from './lost-items/lost-items.module.js';
import { MetricsController } from './metrics/metrics.controller.js';
import { MyDataModule } from './my-data/my-data.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { RetentionModule } from './retention/retention.module.js';
import { SpacesModule } from './spaces/spaces.module.js';
import { SuggestionsModule } from './suggestions/suggestions.module.js';

@Module({
  imports: [
    // Fora do Docker, as variáveis vêm do .env da pasta code/.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '../../.env' }),
    PrismaModule,
    // Antes do login: o limite por IP conta também os pedidos sem sessão (US-23).
    AbuseModule,
    AuthModule,
    EventsModule,
    LostItemsModule,
    FoundItemsModule,
    CasesModule,
    LostCancellationModule,
    MyDataModule,
    ChatModule,
    NotificationsModule,
    RetentionModule,
    SpacesModule,
    SuggestionsModule,
  ],
  controllers: [HealthController, MetricsController],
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
