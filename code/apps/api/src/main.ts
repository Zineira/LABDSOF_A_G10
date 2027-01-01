import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { trustInternalProxies } from './abuse/trust-proxy.js';
import { AppModule } from './app.module.js';
import { AppLogger } from './logging/app-logger.js';
import { setupHttp } from './setup-http.js';

async function bootstrap() {
  // Os logs do arranque esperam pelo AppLogger, que precisa do .env já lido.
  // Os leitores do corpo entram em setupHttp, depois do correlation ID.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });
  app.useLogger(new AppLogger(app.get(ConfigService).get('LOG_FORMAT')));
  trustInternalProxies(app);
  setupHttp(app);
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3001);
}
await bootstrap();
