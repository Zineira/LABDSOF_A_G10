import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AbuseBlocks } from './abuse-blocks.js';
import { AbuseLimits } from './abuse-limits.js';
import { AbuseModule } from './abuse.module.js';
import { trustInternalProxies } from './trust-proxy.js';

@Controller()
class PagesController {
  @Get('page')
  page() {
    return 'ok';
  }

  @Get('health')
  health() {
    return 'ok';
  }
}

// O guard, o filtro e o trust proxy juntos, com pedidos HTTP a sério e sem base de dados.
describe('IP limit', () => {
  let app: NestExpressApplication;
  const blocks = { record: vi.fn() };

  beforeEach(async () => {
    blocks.record.mockClear();
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        AbuseModule,
      ],
      controllers: [PagesController],
    })
      .overrideProvider(AbuseLimits)
      .useValue({ ipPerMinute: 2 })
      .overrideProvider(AbuseBlocks)
      .useValue(blocks)
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    trustInternalProxies(app);
    await app.init();
  });

  afterEach(() => app.close());

  const get = (path: string, ip: string) =>
    request(app.getHttpServer()).get(path).set('X-Forwarded-For', ip);

  it('answers 429 with Retry-After above the limit, and only to that IP', async () => {
    await get('/page', '193.136.60.1').expect(200);
    await get('/page', '193.136.60.1').expect(200);

    const blocked = await get('/page', '193.136.60.1').expect(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(blocked.body).toMatchObject({ statusCode: 429 });
    // Sem o IP: nunca vai para os logs nem para a auditoria.
    expect(blocks.record).toHaveBeenCalledExactlyOnceWith('ip');
    await get('/page', '193.136.60.2').expect(200);
  });

  it('cannot be escaped by adding a made-up IP in front of the real one', async () => {
    await get('/page', '1.1.1.1, 193.136.60.1').expect(200);
    await get('/page', '2.2.2.2, 193.136.60.1').expect(200);

    await get('/page', '3.3.3.3, 193.136.60.1').expect(429);
  });

  it('never blocks the health check', async () => {
    for (let i = 0; i < 5; i += 1)
      await get('/health', '193.136.60.1').expect(200);
  });
});
