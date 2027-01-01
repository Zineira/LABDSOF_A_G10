import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import request from 'supertest';
import { parse } from 'yaml';
import { AppModule } from '../src/app.module.js';
import {
  type ValidatedSuggestion,
  ValidatedSuggestions,
} from '../src/cases/validated-suggestions.js';
import { WorkerClient } from '../src/chat/worker.client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { SpacesClient } from '../src/spaces/spaces.client.js';
import { createEvent } from '../src/events/event.js';
import type { MatchSuggested } from '../src/suggestions/match-suggested.js';
import { SuggestionsService } from '../src/suggestions/suggestions.service.js';
import { setupHttp } from '../src/setup-http.js';
import { asUser, asUserId } from './support/auth.js';
import { newCaseCode } from './support/case-code.js';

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
  const foundItemIds: string[] = [];
  // As sugestões validadas são da F4 (US-14): um stub aponta o código do caso para uma
  // perda e um objeto reais, como no cases.e2e-spec.ts.
  const suggestions = new Map<string, ValidatedSuggestion>();

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(WorkerClient)
      .useValue(worker)
      .overrideProvider(SpacesClient)
      .useValue(spaces)
      .overrideProvider(ValidatedSuggestions)
      .useValue({
        findByCaseCode: (code: string) =>
          Promise.resolve(suggestions.get(code) ?? null),
        closeOnHandover: () => Promise.resolve(),
      })
      .compile();

    // Como no main.ts.
    app = moduleFixture.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    setupHttp(app);
    await app.init();
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    await prisma.deskConfirmation.deleteMany({
      where: { foundItemId: { in: foundItemIds } },
    });
    await prisma.foundItem.deleteMany({ where: { id: { in: foundItemIds } } });
    await prisma.lostItemReport.deleteMany({
      where: { id: { in: createdIds } },
    });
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

  it('PATCH /lost-items/{id} and its cancel return a LostItemReport', async () => {
    op('PATCH', '/lost-items/{id}');
    op('POST', '/lost-items/{id}/cancel');
    const report = {
      description: 'guarda-chuva verde',
      locations: ['B201'],
      lostFrom: '2026-12-03T13:00:00.000Z',
      lostTo: '2026-12-03T17:00:00.000Z',
    };

    const created = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send(report)
      .expect(201);
    createdIds.push(created.body.id);

    const edited = await request(app.getHttpServer())
      .patch(`/lost-items/${created.body.id}`)
      .set(asUser(app, 'member'))
      .send({ ...report, details: 'cabo de madeira' })
      .expect(200);
    expectSchema(edited.body, 'LostItemReport');

    const cancelled = await request(app.getHttpServer())
      .post(`/lost-items/${created.body.id}/cancel`)
      .set(asUser(app, 'member'))
      .expect(200);
    expectSchema(cancelled.body, 'LostItemReport');

    const again = await request(app.getHttpServer())
      .post(`/lost-items/${created.body.id}/cancel`)
      .set(asUser(app, 'member'))
      .expect(409);
    expectSchema(again.body, 'Error');
  });

  it('GET and DELETE /me/data return the data and what was erased', async () => {
    op('GET', '/me/data');
    op('DELETE', '/me/data');
    // Uma pessoa só deste teste: apagar os dados da Marta estragava os outros.
    const prisma = app.get(PrismaService);
    const id = randomUUID();
    await prisma.user.create({
      data: { id, name: 'Teste', email: `${id}@isep.test`, role: 'MEMBER' },
    });
    try {
      const created = await request(app.getHttpServer())
        .post('/lost-items')
        .set(asUserId(app, id))
        .send({
          description: 'guarda-chuva verde',
          locations: ['B201'],
          lostFrom: '2026-12-03T13:00:00.000Z',
          lostTo: '2026-12-03T17:00:00.000Z',
        })
        .expect(201);
      createdIds.push(created.body.id);
      await prisma.notification.create({
        data: {
          recipientId: id,
          type: 'MATCH_FOUND',
          dedupKey: `contract:${id}`,
          subject: 'Aviso',
          body: 'Texto',
        },
      });

      const data = await request(app.getHttpServer())
        .get('/me/data')
        .set(asUserId(app, id))
        .expect(200);
      expectResponse(data.body, '/me/data', 'get');
      expect(data.body.lostReports).toHaveLength(1);
      expect(data.body.notifications).toHaveLength(1);

      const erased = await request(app.getHttpServer())
        .delete('/me/data')
        .set(asUserId(app, id))
        .expect(200);
      expectResponse(erased.body, '/me/data', 'delete');
    } finally {
      await prisma.user.delete({ where: { id } });
    }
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

  it('the desk returns a Case and a DeskConfirmation, from opening the case to the handover', async () => {
    op('GET', '/cases/{caseCode}');
    op('GET', '/cases/without-notice/{foundItemId}');
    op('POST', '/desk-confirmations');
    op('POST', '/desk-confirmations/{id}/handover');
    const server = app.getHttpServer();
    const guard = asUser(app, 'guard');

    const item = await request(server)
      .post('/found-items')
      .set(guard)
      .send({
        category: 'carregadores',
        description: 'carregador branco de portátil',
        location: 'B201',
        foundAt: '2026-12-03T10:30:00.000Z',
        dropOffPointId: 'bloco-b',
        privateDetails: { marks: 'autocolante azul' },
      })
      .expect(201);
    foundItemIds.push(item.body.id);
    const report = await request(server)
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({
        description: 'carregador de portátil',
        locations: ['B201'],
        lostFrom: '2026-12-03T08:00:00.000Z',
        lostTo: '2026-12-03T10:00:00.000Z',
      })
      .expect(201);
    createdIds.push(report.body.id);
    const caseCode = newCaseCode();
    suggestions.set(caseCode, {
      suggestionId: randomUUID(),
      caseCode,
      lostReportId: report.body.id,
      foundItemId: item.body.id,
    });

    const withNotice = await request(server)
      .get(`/cases/${caseCode}`)
      .set(guard)
      .expect(200);
    expectResponse(withNotice.body, '/cases/{caseCode}', 'get');

    const withoutNotice = await request(server)
      .get(`/cases/without-notice/${item.body.id}`)
      .set(guard)
      .expect(200);
    expectResponse(
      withoutNotice.body,
      '/cases/without-notice/{foundItemId}',
      'get',
    );

    const approved = await request(server)
      .post('/desk-confirmations')
      .set(guard)
      .send({ caseCode, result: 'APPROVED', identityCheck: 'ISEP_CARD' })
      .expect(201);
    expectSchema(approved.body, 'DeskConfirmation');

    // Com a posse aprovada, o caso traz o `approval`.
    const pending = await request(server)
      .get(`/cases/${caseCode}`)
      .set(guard)
      .expect(200);
    expect(pending.body.approval).not.toBeNull();
    expectResponse(pending.body, '/cases/{caseCode}', 'get');

    const handedOver = await request(server)
      .post(`/desk-confirmations/${approved.body.id}/handover`)
      .set(guard)
      .expect(201);
    expectSchema(handedOver.body, 'DeskConfirmation');

    const forbidden = await request(server)
      .get(`/cases/${caseCode}`)
      .set(asUser(app, 'member'))
      .expect(403);
    expectSchema(forbidden.body, 'Error');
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

  it('the guard queue, validation and rejection follow the F4 contract', async () => {
    op('GET', '/match-suggestions');
    op('POST', '/match-suggestions/{id}/validate');
    op('POST', '/match-suggestions/{id}/reject');
    const prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const lost = async (description: string) => {
      const res = await request(server)
        .post('/lost-items')
        .set(asUser(app, 'member'))
        .send({
          description,
          locations: ['B201'],
          lostFrom: '2026-12-01T08:00:00.000Z',
          lostTo: '2026-12-01T12:00:00.000Z',
        })
        .expect(201);
      createdIds.push(res.body.id);
      return res.body.id as string;
    };
    const found = async () =>
      (
        await request(server)
          .post('/found-items')
          .set(asUser(app, 'guard'))
          .send({
            category: 'carregadores',
            description: 'Carregador branco',
            location: 'B201',
            foundAt: '2026-12-01T10:30:00.000Z',
            dropOffPointId: 'bloco-b',
          })
          .expect(201)
      ).body.id as string;
    const pairs = [
      [await lost('carregador branco'), await found()],
      [await lost('garrafa azul'), await found()],
    ];
    const suggestions = app.get(SuggestionsService);
    for (const [lostReportId, foundItemId] of pairs)
      await suggestions.record(
        createEvent<MatchSuggested>({
          type: 'MatchSuggested',
          lostReportId,
          foundItemId,
          score: {
            value: 0.8,
            origin: 'RULES',
            version: 'rules-v1',
            explanation: 'mesma categoria; mesma sala',
          },
        }),
      );

    try {
      const queue = await request(server)
        .get('/match-suggestions')
        .set(asUser(app, 'guard'))
        .expect(200);
      expectResponse(queue.body, '/match-suggestions', 'get');
      const [first, second] = pairs.map(
        ([lostReportId]) =>
          queue.body.find(
            (s: { lostReport: { id: string } }) =>
              s.lostReport.id === lostReportId,
          ).id as string,
      );

      const validated = await request(server)
        .post(`/match-suggestions/${first}/validate`)
        .set(asUser(app, 'guard'))
        .expect(200);
      expectResponse(
        validated.body,
        '/match-suggestions/{id}/validate',
        'post',
      );

      await request(server)
        .post(`/match-suggestions/${second}/reject`)
        .set(asUser(app, 'guard'))
        .send({ reason: 'cor diferente' })
        .expect(204);
      const invalid = await request(server)
        .post(`/match-suggestions/${second}/reject`)
        .set(asUser(app, 'guard'))
        .send({})
        .expect(400);
      expectSchema(invalid.body, 'Error');
    } finally {
      const foundItemIds = pairs.map(([, foundItemId]) => foundItemId);
      await prisma.matchSuggestion.deleteMany({
        where: { foundItemId: { in: foundItemIds } },
      });
      await prisma.foundItem.deleteMany({
        where: { id: { in: foundItemIds } },
      });
    }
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
