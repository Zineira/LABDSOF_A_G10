import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import {
  type ValidatedSuggestion,
  ValidatedSuggestions,
} from '../src/cases/validated-suggestions.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUser, TEST_USERS } from './support/auth.js';
import { newCaseCode } from './support/case-code.js';

// As sugestões validadas são da F4 (US-14), que ainda não existe: um stub aponta um
// código do caso para uma perda e um objeto reais. O resto corre contra a base de dados.
describe('Cases at the desk (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const suggestions = new Map<string, ValidatedSuggestion>();
  const caseCode = newCaseCode();
  let foundItemId: string;
  let lostReportId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ValidatedSuggestions)
      .useValue({
        findByCaseCode: (code: string) =>
          Promise.resolve(suggestions.get(code) ?? null),
      })
      .compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    const item = await request(app.getHttpServer())
      .post('/found-items')
      .set(asUser(app, 'guard'))
      .send({
        category: 'carregadores',
        description: 'Carregador branco de portátil',
        location: 'B201',
        foundAt: '2026-12-01T10:30:00.000Z',
        dropOffPointId: 'bloco-b',
        privateDetails: { marks: 'Autocolante azul', serialNumber: 'SN-12345' },
      })
      .expect(201);
    foundItemId = item.body.id;

    const report = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({
        description: 'Carregador de portátil',
        details: 'Tem um autocolante',
        locations: ['B201'],
        lostFrom: '2026-12-01T08:00:00.000Z',
        lostTo: '2026-12-01T10:00:00.000Z',
      })
      .expect(201);
    lostReportId = report.body.id;

    suggestions.set(caseCode, {
      suggestionId: randomUUID(),
      caseCode,
      lostReportId,
      foundItemId,
    });
  });

  afterAll(async () => {
    await prisma.foundItem.deleteMany({ where: { id: foundItemId } });
    await prisma.lostItemReport.deleteMany({ where: { id: lostReportId } });
    await app.close();
  });

  const get = (path: string, who: 'guard' | 'member' | 'admin' = 'guard') =>
    request(app.getHttpServer()).get(path).set(asUser(app, who));

  it('opens the case by its code, with the lost report next to the item and its private details', async () => {
    const res = await get(`/cases/${caseCode}`).expect(200);

    expect(res.body).toMatchObject({
      caseCode,
      suggestionId: suggestions.get(caseCode)?.suggestionId,
      withoutNotice: false,
      lostReport: {
        id: lostReportId,
        description: 'Carregador de portátil',
        details: 'Tem um autocolante',
        locations: ['B201'],
        approximateLocation: false,
        lostBetween: {
          from: '2026-12-01T08:00:00.000Z',
          to: '2026-12-01T10:00:00.000Z',
        },
        // O nome de quem registou a perda (EN-21), para confirmar a identidade.
        owner: { name: TEST_USERS.member.name },
      },
      foundItem: {
        id: foundItemId,
        status: 'IN_CUSTODY',
        privateDetails: { marks: 'Autocolante azul', serialNumber: 'SN-12345' },
      },
    });
  });

  it('suggests one question per private detail, without the answers', async () => {
    const res = await get(`/cases/${caseCode}`).expect(200);

    expect(res.body.questions).toHaveLength(2);
    const questions = res.body.questions.join(' ');
    expect(questions).not.toContain('azul');
    expect(questions).not.toContain('SN-12345');
  });

  it('opens a case without notice from an inventory item', async () => {
    const res = await get(`/cases/without-notice/${foundItemId}`).expect(200);

    expect(res.body).toMatchObject({
      caseCode: null,
      suggestionId: null,
      withoutNotice: true,
      lostReport: null,
      foundItem: {
        id: foundItemId,
        privateDetails: { marks: 'Autocolante azul' },
      },
    });
    expect(res.body.questions).toHaveLength(2);
  });

  it('answers 404 for a case code or an item that does not exist', async () => {
    await get(`/cases/${newCaseCode()}`).expect(404);
    await get(`/cases/without-notice/${randomUUID()}`).expect(404);
  });

  it('answers 400 for an item id that is not a UUID', async () => {
    await get('/cases/without-notice/not-a-uuid').expect(400);
  });

  it('is only for guards: 401 without a session, 403 for members and admins', async () => {
    await request(app.getHttpServer()).get(`/cases/${caseCode}`).expect(401);
    await get(`/cases/${caseCode}`, 'member').expect(403);
    await get(`/cases/${caseCode}`, 'admin').expect(403);
    await get(`/cases/without-notice/${foundItemId}`, 'member').expect(403);
    await get(`/cases/without-notice/${foundItemId}`, 'admin').expect(403);
  });

  it('does not change the item when the case is opened', async () => {
    const before = await prisma.foundItem.findUniqueOrThrow({
      where: { id: foundItemId },
      select: { status: true, version: true },
    });

    await get(`/cases/${caseCode}`).expect(200);
    await get(`/cases/without-notice/${foundItemId}`).expect(200);

    const after = await prisma.foundItem.findUniqueOrThrow({
      where: { id: foundItemId },
      select: { status: true, version: true },
    });
    expect(after).toEqual(before);
  });
});
