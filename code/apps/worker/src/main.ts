import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AppLogger } from './logging/app-logger.js';

async function bootstrap() {
  // Os logs do arranque esperam pelo AppLogger, que precisa do .env já lido.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(new AppLogger(app.get(ConfigService).get('LOG_FORMAT')));
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3002);
}
await bootstrap();
