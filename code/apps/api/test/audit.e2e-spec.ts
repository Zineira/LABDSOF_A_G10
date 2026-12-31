import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { CORRELATION_HEADER } from '../src/logging/correlation.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupHttp } from '../src/setup-http.js';
import { asUser, TEST_USERS } from './support/auth.js';

// Auditoria das ações sensíveis (US-03), contra a base de dados. As linhas não se podem
// apagar, por isso cada teste usa objetos novos e procura só as linhas deles.
describe('Audit log (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const items: string[] = [];
  const confirmations: string[] = [];
  const lostReports: string[] = [];

  const privateMarks = 'Autocolante do Porto na tampa';

  /** Um objeto só deste teste, em custódia, com detalhes privados. */
  const newItem = async () => {
    const res = await request(app.getHttpServer())
      .post('/found-items')
      .set(asUser(app, 'guard'))
      .send({
        category: 'perifericos',
        description: 'Portátil cinzento',
        location: 'B201',
        foundAt: '2026-12-29T10:30:00.000Z',
        dropOffPointId: 'bloco-b',
        privateDetails: { marks: privateMarks },
      })
      .expect(201);
    items.push(res.body.id);
    return res.body.id as string;
  };

  const auditOf = (foundItemId: string) =>
    request(app.getHttpServer())
      .get('/audit-log')
      .query({ foundItemId })
      .set(asUser(app, 'admin'))
      .expect(200)
      .then((res) => res.body as Array<Record<string, unknown>>);

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    // Como no main.ts, para cada pedido ter o seu correlation ID.
    app = moduleFixture.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    setupHttp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.deskConfirmation.deleteMany({
      where: { id: { in: confirmations } },
    });
    await prisma.foundItem.deleteMany({ where: { id: { in: items } } });
    await prisma.lostItemReport.deleteMany({
      where: { id: { in: lostReports } },
    });
    await app.close();
  });

  it('records who saw the private details of an item, when, and the correlation ID', async () => {
    const foundItemId = await newItem();

    await request(app.getHttpServer())
      .get(`/found-items/${foundItemId}`)
      .set(asUser(app, 'guard'))
      .set(CORRELATION_HEADER, 'audit-test-0001')
      .expect(200);

    const [entry] = await auditOf(foundItemId);
    expect(entry).toMatchObject({
      action: 'PRIVATE_DETAILS_VIEWED',
      actor: {
        id: TEST_USERS.guard.id,
        role: 'GUARD',
        name: TEST_USERS.guard.name,
      },
      foundItemId,
      correlationId: 'audit-test-0001',
    });
    expect(new Date(entry.createdAt as string).getTime()).toBeGreaterThan(
      Date.now() - 60_000,
    );
  });

  it('records the case opened at the desk, the decision and the handover', async () => {
    const foundItemId = await newItem();

    await request(app.getHttpServer())
      .get(`/cases/without-notice/${foundItemId}`)
      .set(asUser(app, 'guard'))
      .expect(200);
    const decided = await request(app.getHttpServer())
      .post('/desk-confirmations')
      .set(asUser(app, 'guard'))
      .send({ foundItemId, result: 'APPROVED', identityCheck: 'ISEP_CARD' })
      .expect(201);
    confirmations.push(decided.body.id);
    await request(app.getHttpServer())
      .post(`/desk-confirmations/${decided.body.id}/handover`)
      .set(asUser(app, 'guard'))
      .expect(201);

    const entries = await auditOf(foundItemId);
    // Os mais recentes primeiro.
    expect(entries.map((entry) => entry.action)).toEqual([
      'ITEM_HANDED_OVER',
      'CLAIM_APPROVED',
      'PRIVATE_DETAILS_VIEWED',
    ]);
    expect(entries[0].targetId).toBe(decided.body.id);
    expect(entries[1].targetId).toBe(decided.body.id);
  });

  it('records a rejected claim', async () => {
    const foundItemId = await newItem();

    const decided = await request(app.getHttpServer())
      .post('/desk-confirmations')
      .set(asUser(app, 'guard'))
      .send({
        foundItemId,
        result: 'REJECTED',
        rejectionReason: 'Não soube dizer a marca',
      })
      .expect(201);
    confirmations.push(decided.body.id);

    const [entry] = await auditOf(foundItemId);
    expect(entry).toMatchObject({
      action: 'CLAIM_REJECTED',
      targetId: decided.body.id,
    });
  });

  it('records nothing when the request fails', async () => {
    const foundItemId = await newItem();

    // Já não está em custódia depois de aprovada: a segunda decisão dá 409.
    const decided = await request(app.getHttpServer())
      .post('/desk-confirmations')
      .set(asUser(app, 'guard'))
      .send({ foundItemId, result: 'APPROVED', identityCheck: 'ISEP_CARD' })
      .expect(201);
    confirmations.push(decided.body.id);
    await request(app.getHttpServer())
      .post('/desk-confirmations')
      .set(asUser(app, 'guard'))
      .send({ foundItemId, result: 'APPROVED', identityCheck: 'ISEP_CARD' })
      .expect(409);

    const entries = await auditOf(foundItemId);
    expect(entries.map((entry) => entry.action)).toEqual(['CLAIM_APPROVED']);
  });

  it('records that the inventory was seen, with how many items it showed', async () => {
    const before = new Date().toISOString();
    const res = await request(app.getHttpServer())
      .get('/found-items')
      .set(asUser(app, 'admin'))
      .expect(200);

    const audit = await request(app.getHttpServer())
      .get('/audit-log')
      .query({
        action: 'INVENTORY_VIEWED',
        actorId: TEST_USERS.admin.id,
        from: before,
      })
      .set(asUser(app, 'admin'))
      .expect(200);
    expect(audit.body[0]).toMatchObject({
      action: 'INVENTORY_VIEWED',
      detail: String(res.body.length),
      foundItemId: null,
    });
  });

  it('records when the guard or the admin opens a lost report, but not when its owner does', async () => {
    const report = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({
        description: 'Portátil cinzento',
        locations: ['B201'],
        lostFrom: '2026-12-29T08:00:00.000Z',
        lostTo: '2026-12-29T10:00:00.000Z',
      })
      .expect(201);
    lostReports.push(report.body.id);

    for (const who of ['member', 'guard', 'admin'] as const) {
      await request(app.getHttpServer())
        .get(`/lost-items/${report.body.id}`)
        .set(asUser(app, who))
        .expect(200);
    }

    const rows = await prisma.auditEntry.findMany({
      where: { targetId: report.body.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(rows.map((row) => [row.action, row.actorId])).toEqual([
      ['LOST_REPORT_VIEWED', TEST_USERS.guard.id],
      ['LOST_REPORT_VIEWED', TEST_USERS.admin.id],
    ]);
  });

  it('keeps personal data out of the audit (NFR-02)', async () => {
    const foundItemId = await newItem();
    await request(app.getHttpServer())
      .get(`/found-items/${foundItemId}`)
      .set(asUser(app, 'guard'))
      .expect(200);

    const rows = await prisma.auditEntry.findMany({ where: { foundItemId } });
    expect(rows).not.toHaveLength(0);
    expect(JSON.stringify(rows)).not.toContain(privateMarks);
  });

  it('cannot be changed or deleted, not even straight in the database', async () => {
    const foundItemId = await newItem();
    await request(app.getHttpServer())
      .get(`/found-items/${foundItemId}`)
      .set(asUser(app, 'guard'))
      .expect(200);
    const [row] = await prisma.auditEntry.findMany({ where: { foundItemId } });

    await expect(
      prisma.auditEntry.update({
        where: { id: row.id },
        data: { actorId: TEST_USERS.admin.id },
      }),
    ).rejects.toThrow(/só aceita linhas novas/);
    await expect(
      prisma.auditEntry.delete({ where: { id: row.id } }),
    ).rejects.toThrow(/só aceita linhas novas/);
    await expect(
      prisma.$executeRawUnsafe('TRUNCATE "cases"."audit_log"'),
    ).rejects.toThrow(/só aceita linhas novas/);

    const [still] = await prisma.auditEntry.findMany({ where: { id: row.id } });
    expect(still.actorId).toBe(TEST_USERS.guard.id);
  });

  it('lets only the admin read it', async () => {
    for (const who of ['member', 'guard'] as const) {
      await request(app.getHttpServer())
        .get('/audit-log')
        .set(asUser(app, who))
        .expect(403);
    }
    await request(app.getHttpServer()).get('/audit-log').expect(401);
  });

  it('rejects filters that are not valid', async () => {
    await request(app.getHttpServer())
      .get('/audit-log')
      .query({ action: 'NOPE' })
      .set(asUser(app, 'admin'))
      .expect(400);
    await request(app.getHttpServer())
      .get('/audit-log')
      .query({ foundItemId: 'not-a-uuid' })
      .set(asUser(app, 'admin'))
      .expect(400);
  });
});
