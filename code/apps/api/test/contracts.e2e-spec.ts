import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import request from 'supertest';
import { parse } from 'yaml';
import { AppModule } from '../src/app.module.js';
import { WorkerClient } from '../src/chat/worker.client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { SpacesClient } from '../src/spaces/spaces.client.js';
import { setupHttp } from '../src/setup-http.js';
import { asUser } from './support/auth.js';

// Teste de contrato (EN-07): as respostas reais da api, contra a base de dados,
// cumprem o contrato em code/contracts/openapi/api.yaml. Cada operação marcada
// como `implemented` no contrato tem de estar coberta aqui.

type Operation = { 'x-status'?: string };
type OpenApi = { paths: Record<string, Record<string, Operation>> };

const doc = parse(
  readFileSync(
    join(import.meta.dirname, '../../../contracts/openapi/api.yaml'),
    'utf8',
  ),
) as OpenApi;

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
ajv.addSchema(doc, 'api.yaml');

/** Valida um corpo contra um esquema do contrato, com a lista de erros na falha. */
function expectSchema(body: unknown, schema: string) {
  expectRef(body, `api.yaml#/components/schemas/${schema}`);
}

/** Valida um corpo contra a resposta 200 em JSON de uma operação do contrato. */
function expectResponse(body: unknown, path: string, method: string) {
  const pointer = path.replaceAll('~', '~0').replaceAll('/', '~1');
  expectRef(
    body,
    `api.yaml#/paths/${pointer}/${method}/responses/200/content/application~1json/schema`,
  );
}

function expectRef(body: unknown, ref: string) {
  const validate = ajv.compile({ $ref: ref });
  expect(validate(body), JSON.stringify(validate.errors)).toBe(true);
}

/** As operações testadas aqui, como "POST /lost-items". */
const covered = new Set<string>();
function op(method: string, path: string) {
  covered.add(`${method} ${path}`);
}

describe('api contract (e2e)', () => {
  let app: NestExpressApplication;
  const worker = { chat: vi.fn() };
  const spaces = { list: vi.fn() };
  const createdIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(WorkerClient)
      .useValue(worker)
      .overrideProvider(SpacesClient)
      .useValue(spaces)
      .compile();

    // Como no main.ts.
    app = moduleFixture.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    setupHttp(app);
    await app.init();
  });

  afterAll(async () => {
    await app
      .get(PrismaService)
      .lostItemReport.deleteMany({ where: { id: { in: createdIds } } });
    await app.close();
  });

  it('POST /lost-items and GET /lost-items/{id} return a LostItemReport', async () => {
    op('POST', '/lost-items');
    op('GET', '/lost-items/{id}');

    const created = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({
        description: 'carregador branco',
        locations: ['B201'],
        lostFrom: '2026-12-03T13:00:00.000Z',
        lostTo: '2026-12-03T17:00:00.000Z',
      })
      .expect(201);
    createdIds.push(created.body.id);
    expectSchema(created.body, 'LostItemReport');

    const read = await request(app.getHttpServer())
      .get(`/lost-items/${created.body.id}`)
      .set(asUser(app, 'member'))
      .expect(200);
    expectSchema(read.body, 'LostItemReport');
  });

  it('errors from /lost-items have the Error shape', async () => {
    const invalid = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({ description: '' })
      .expect(400);
    expectSchema(invalid.body, 'Error');

    const missing = await request(app.getHttpServer())
      .get('/lost-items/00000000-0000-4000-8000-000000000000')
      .set(asUser(app, 'member'))
      .expect(404);
    expectSchema(missing.body, 'Error');

    const anonymous = await request(app.getHttpServer())
      .post('/lost-items')
      .send({ description: 'carregador branco' })
      .expect(401);
    expectSchema(anonymous.body, 'Error');
  });

  it('GET /me/lost-items returns my reports as MyLostReport, also with a possible match', async () => {
    op('GET', '/me/lost-items');

    const created = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({
        description: 'garrafa metálica',
        locations: ['B'],
        approximateLocation: true,
        lostFrom: '2026-12-03T13:00:00.000Z',
        lostTo: '2026-12-03T17:00:00.000Z',
      })
      .expect(201);
    createdIds.push(created.body.id);
    await app.get(PrismaService).lostItemReport.update({
      where: { id: created.body.id },
      data: {
        status: 'POSSIBLE_MATCH',
        caseCode: 'CASO-K7Q4MZ',
        dropOffPointName: 'Portaria H',
        dropOffPointHours: 'Todos os dias, 24 horas',
      },
    });

    const mine = await request(app.getHttpServer())
      .get('/me/lost-items')
      .set(asUser(app, 'member'))
      .expect(200);
    expectResponse(mine.body, '/me/lost-items', 'get');
    expect(mine.body).toContainEqual(
      expect.objectContaining({ id: created.body.id, caseCode: 'CASO-K7Q4MZ' }),
    );

    const anonymous = await request(app.getHttpServer())
      .get('/me/lost-items')
      .expect(401);
    expectSchema(anonymous.body, 'Error');
  });

  it('POST /chat returns a ChatReply during and at the end of the conversation', async () => {
    op('POST', '/chat');

    worker.chat.mockResolvedValueOnce({
      reply: 'Em que sala o perdeste?',
      draft: { kind: 'lost', description: 'casaco', asking: 'location' },
      complete: false,
      usedAi: false,
    });
    const turn = await request(app.getHttpServer())
      .post('/chat')
      .set(asUser(app, 'member'))
      .send({ message: 'perdi um casaco' })
      .expect(200);
    expectSchema(turn.body, 'ChatReply');

    worker.chat.mockResolvedValueOnce({
      reply: 'Obrigado! Registei a perda.',
      draft: {
        kind: 'lost',
        description: 'casaco',
        location: 'biblioteca',
        timeDescription: 'ontem',
        details: 'preto',
      },
      complete: true,
      usedAi: false,
      report: {
        locations: ['biblioteca'],
        approximateLocation: true,
        lostFrom: '2026-12-03T00:00:00.000Z',
        lostTo: '2026-12-03T23:59:00.000Z',
      },
    });
    const last = await request(app.getHttpServer())
      .post('/chat')
      .set(asUser(app, 'member'))
      .send({ message: 'sim' })
      .expect(200);
    createdIds.push(last.body.saved.id);
    expectSchema(last.body, 'ChatReply');
  });

  it('GET /spaces returns the spaces without a session', async () => {
    op('GET', '/spaces');
    spaces.list.mockResolvedValue([
      { code: 'B201', building: 'B', name: 'Sala B201' },
    ]);
    const res = await request(app.getHttpServer()).get('/spaces').expect(200);
    expect(['live', 'cache']).toContain(res.headers['x-spaces-source']);
    expectResponse(res.body, '/spaces', 'get');
  });

  it('GET /health returns a Health', async () => {
    op('GET', '/health');
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expectSchema(res.body, 'Health');
  });

  it('GET /metrics returns text', async () => {
    op('GET', '/metrics');
    await request(app.getHttpServer())
      .get('/metrics')
      .expect(200)
      .expect('Content-Type', /^text\/plain/);
  });

  it('every implemented operation in the contract is covered by this test', () => {
    const implemented = Object.entries(doc.paths).flatMap(([path, item]) =>
      Object.entries(item)
        .filter(([, operation]) => operation['x-status'] === 'implemented')
        .map(([method]) => `${method.toUpperCase()} ${path}`),
    );
    expect([...covered].sort()).toEqual(implemented.sort());
  });
});
