import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { setupHttp } from '../src/setup-http.js';
import { asUser } from './support/auth.js';

// As métricas da api completa: contam os pedidos pela rota, nunca pelo ID que
// vinha no URL (EN-06, T-13).
describe('Metrics (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    // Como no main.ts.
    app = moduleFixture.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    setupHttp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /metrics counts requests by route and never shows the id', async () => {
    const id = '00000000-0000-4000-8000-000000000000';
    await request(app.getHttpServer())
      .get(`/lost-items/${id}`)
      .set(asUser(app, 'member'))
      .expect(404);
    await request(app.getHttpServer()).get('/health').expect(200);

    const res = await request(app.getHttpServer()).get('/metrics').expect(200);

    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toContain(
      'http_requests_total{method="GET",route="/lost-items/:id",status="404"} 1',
    );
    expect(res.text).not.toContain(id);
    // O /health e o próprio /metrics ficam de fora.
    expect(res.text).not.toContain('route="/health"');
    expect(res.text).not.toContain('route="/metrics"');
  });
});
