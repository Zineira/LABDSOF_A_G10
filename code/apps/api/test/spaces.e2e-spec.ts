import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { setupHttp } from '../src/setup-http.js';

// Integração com o simulador do catálogo de espaços (US-30): arranca o simulador
// real, como processo à parte, e verifica a api com ele a funcionar, em baixo e
// sem nunca ter respondido.

const SIMULATOR = join(
  import.meta.dirname,
  '../../../simulators/spaces/server.mjs',
);
const PORT = 4789;

async function startSimulator(): Promise<ChildProcess> {
  const child = spawn(process.execPath, [SIMULATOR], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await once(child.stdout!, 'data');
  return child;
}

async function createApp(): Promise<NestExpressApplication> {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleFixture.createNestApplication<NestExpressApplication>({
    bodyParser: false,
  });
  setupHttp(app);
  await app.init();
  return app;
}

describe('GET /spaces (e2e, with the simulator)', () => {
  let simulator: ChildProcess | undefined;
  let app: NestExpressApplication;

  beforeAll(() => {
    process.env.SPACES_URL = `http://127.0.0.1:${PORT}`;
    // Sem cache recente: cada pedido vai ao simulador.
    process.env.SPACES_CACHE_TTL_MS = '0';
    process.env.SPACES_TIMEOUT_MS = '1000';
  });

  afterEach(async () => {
    await app?.close();
    if (simulator && simulator.exitCode === null) {
      simulator.kill();
      await once(simulator, 'exit');
    }
    simulator = undefined;
  });

  afterAll(() => {
    delete process.env.SPACES_URL;
    delete process.env.SPACES_CACHE_TTL_MS;
    delete process.env.SPACES_TIMEOUT_MS;
  });

  it('returns the simulator spaces and, once it goes down, the cached ones', async () => {
    simulator = await startSimulator();
    app = await createApp();

    const live = await request(app.getHttpServer()).get('/spaces').expect(200);
    expect(live.headers['x-spaces-source']).toBe('live');
    expect(live.body).toContainEqual({
      code: 'B201',
      building: 'B',
      name: 'Sala B201',
    });

    simulator.kill();
    await once(simulator, 'exit');

    const cached = await request(app.getHttpServer())
      .get('/spaces')
      .expect(200);
    expect(cached.headers['x-spaces-source']).toBe('cache');
    expect(cached.body).toEqual(live.body);
  });

  it('answers 503 when the simulator never answered', async () => {
    app = await createApp();

    await request(app.getHttpServer()).get('/spaces').expect(503);
  });

  it('needs no session', async () => {
    simulator = await startSimulator();
    app = await createApp();

    // Sem o header Authorization: o formulário pede a lista antes de haver sessão.
    await request(app.getHttpServer()).get('/spaces').expect(200);
  });
});
