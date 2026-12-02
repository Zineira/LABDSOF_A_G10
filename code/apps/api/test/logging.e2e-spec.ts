import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { AppLogger } from '../src/logging/app-logger.js';

// Segue um pedido pelos logs: o correlation ID volta na resposta e a linha do
// pedido tem a rota, nunca o ID que vinha no URL (EN-05, NFR-02).
describe('Logging (e2e)', () => {
  let app: INestApplication;
  // Guarda as linhas em vez de as escrever, para os testes as lerem.
  const write = vi
    .spyOn(process.stdout, 'write')
    .mockImplementation(() => true);

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useLogger(new AppLogger());
    await app.init();
  });

  afterAll(async () => {
    write.mockRestore();
    await app.close();
  });

  beforeEach(() => write.mockClear());

  /** As linhas JSON escritas pelo logger desde o início do teste. */
  function logLines(): Record<string, unknown>[] {
    return write.mock.calls
      .map(([chunk]) => String(chunk))
      .filter((line) => line.startsWith('{'))
      .map((line) => JSON.parse(line));
  }

  it('returns the correlation id received and logs the request with it', async () => {
    const id = '00000000-0000-4000-8000-000000000000';

    const res = await request(app.getHttpServer())
      .get(`/lost-items/${id}`)
      .set('x-correlation-id', 'e2e-trace-1')
      .expect(404);

    expect(res.headers['x-correlation-id']).toBe('e2e-trace-1');
    expect(logLines()).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        context: 'HTTP',
        message: 'request',
        correlationId: 'e2e-trace-1',
        method: 'GET',
        route: '/lost-items/:id',
        status: 404,
      }),
    );
    expect(JSON.stringify(logLines())).not.toContain(id);
  });

  it('creates a correlation id when the request has none and skips passing health checks', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.headers['x-correlation-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(logLines()).not.toContainEqual(
      expect.objectContaining({ route: '/health' }),
    );
  });
});
