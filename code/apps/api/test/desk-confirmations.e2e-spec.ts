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

type Who = 'guard' | 'member' | 'admin';

// As sugestões validadas são da F4 (US-14), que ainda não existe: um stub aponta cada
// código do caso para uma perda e um objeto reais. O resto corre contra a base de dados.
describe('Desk confirmations (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const suggestions = new Map<string, ValidatedSuggestion>();
  const items: string[] = [];
  const reports: string[] = [];

  const reason = 'Não soube dizer o que tinha dentro';

  /** Um objeto só deste teste, em custódia, com detalhes privados. */
  const newItem = async () => {
    const res = await request(app.getHttpServer())
      .post('/found-items')
      .set(asUser(app, 'guard'))
      .send({
        category: 'chaves',
        description: 'Porta-chaves com três chaves',
        location: 'B201',
        foundAt: '2026-12-01T10:30:00.000Z',
        dropOffPointId: 'portaria-h',
        privateDetails: { contents: 'Três chaves e um cartão' },
      })
      .expect(201);
    items.push(res.body.id);
    return res.body as { id: string; custodyCode: string };
  };

  const newReport = async () => {
    const res = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({
        description: 'Porta-chaves',
        details: 'Três chaves',
        locations: ['B201'],
        lostFrom: '2026-12-03T13:00:00.000Z',
        lostTo: '2026-12-03T17:00:00.000Z',
      })
      .expect(201);
    reports.push(res.body.id);
    return res.body.id as string;
  };

  /** Um código do caso, com aviso, para um objeto e uma perda. */
  const newCase = async () => {
    const [item, lostReportId] = await Promise.all([newItem(), newReport()]);
    const caseCode = newCaseCode();
    const suggestionId = randomUUID();
    suggestions.set(caseCode, {
      suggestionId,
      caseCode,
      lostReportId,
      foundItemId: item.id,
    });
    return { caseCode, suggestionId, lostReportId, item };
  };

  const decide = (body: object, who: Who = 'guard') =>
    request(app.getHttpServer())
      .post('/desk-confirmations')
      .set(asUser(app, who))
      .send(body);

  const approval = (foundItemId: string) => ({
    foundItemId,
    result: 'APPROVED',
    identityCheck: 'ISEP_CARD',
  });

  const rejection = (foundItemId: string) => ({
    foundItemId,
    result: 'REJECTED',
    rejectionReason: reason,
  });

  const stateOf = (id: string) =>
    prisma.foundItem.findUniqueOrThrow({
      where: { id },
      select: { status: true, version: true },
    });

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
  });

  afterAll(async () => {
    await prisma.deskConfirmation.deleteMany({
      where: { foundItemId: { in: items } },
    });
    await prisma.foundItem.deleteMany({ where: { id: { in: items } } });
    await prisma.lostItemReport.deleteMany({ where: { id: { in: reports } } });
    await app.close();
  });

  it('approves without notice: the item goes to «Em confirmação»', async () => {
    const item = await newItem();
    const before = await stateOf(item.id);

    const res = await decide(approval(item.id)).expect(201);

    expect(res.body).toMatchObject({
      id: expect.any(String),
      foundItemId: item.id,
      lostReportId: null,
      suggestionId: null,
      caseCode: null,
      withoutNotice: true,
      status: 'APPROVED',
      identityCheck: 'ISEP_CARD',
      rejectionReason: null,
    });
    expect(await stateOf(item.id)).toEqual({
      status: 'IN_CONFIRMATION',
      version: before.version + 1,
    });
    const stored = await prisma.deskConfirmation.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(stored.guardId).toBe(TEST_USERS.guard.id);
  });

  it('rejects with a reason: the item stays in custody, as it was', async () => {
    const item = await newItem();
    const before = await stateOf(item.id);

    const res = await decide({
      ...rejection(item.id),
      identityCheck: 'ID_DOCUMENT',
    }).expect(201);

    expect(res.body).toMatchObject({
      status: 'REJECTED',
      rejectionReason: reason,
      identityCheck: 'ID_DOCUMENT',
    });
    expect(await stateOf(item.id)).toEqual(before);
  });

  it('decides on the case of a notice, with its lost report, suggestion and code', async () => {
    const { caseCode, suggestionId, lostReportId, item } = await newCase();

    const res = await decide({
      caseCode,
      result: 'APPROVED',
      identityCheck: 'ID_DOCUMENT',
    }).expect(201);

    expect(res.body).toMatchObject({
      foundItemId: item.id,
      lostReportId,
      suggestionId,
      caseCode,
      withoutNotice: false,
      status: 'APPROVED',
    });
    expect((await stateOf(item.id)).status).toBe('IN_CONFIRMATION');
  });

  it('links the lost report of the person, without notice', async () => {
    const [item, lostReportId] = await Promise.all([newItem(), newReport()]);

    const res = await decide({ ...approval(item.id), lostReportId }).expect(
      201,
    );

    expect(res.body).toMatchObject({ lostReportId, withoutNotice: true });
  });

  it('publishes ClaimDecided with ids only, never the reason or the guard', async () => {
    const { caseCode, suggestionId, lostReportId, item } = await newCase();

    const res = await decide({
      caseCode,
      result: 'REJECTED',
      rejectionReason: reason,
    }).expect(201);

    const [row] = await prisma.outboxEvent.findMany({
      where: {
        type: 'ClaimDecided',
        payload: { path: ['deskConfirmationId'], equals: res.body.id },
      },
    });
    expect(row.payload).toEqual({
      type: 'ClaimDecided',
      eventId: row.id,
      occurredAt: expect.any(String),
      deskConfirmationId: res.body.id,
      foundItemId: item.id,
      lostReportId,
      suggestionId,
      caseCode,
      withoutNotice: false,
      status: 'REJECTED',
    });
    const text = JSON.stringify(row.payload);
    expect(text).not.toContain(reason);
    expect(text).not.toContain(TEST_USERS.guard.id);
    expect(text).not.toContain('Três chaves');
    expect(text).not.toContain(item.custodyCode);
  });

  describe('one approval per item (rule 13)', () => {
    it('answers 409 to a second approval, and to any decision on an item no longer in custody', async () => {
      const item = await newItem();
      await decide(approval(item.id)).expect(201);

      await decide(approval(item.id)).expect(409);
      await decide(rejection(item.id)).expect(409);

      expect(
        await prisma.deskConfirmation.count({
          where: { foundItemId: item.id },
        }),
      ).toBe(1);
    });

    it('lets only one of two approvals at the same time through', async () => {
      const item = await newItem();

      const results = await Promise.all([
        decide(approval(item.id)),
        decide({ ...approval(item.id), identityCheck: 'ID_DOCUMENT' }),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(
        await prisma.deskConfirmation.count({
          where: { foundItemId: item.id, status: 'APPROVED' },
        }),
      ).toBe(1);
      expect((await stateOf(item.id)).status).toBe('IN_CONFIRMATION');
    });

    it('is also kept by the database, even if the item check were skipped', async () => {
      const item = await newItem();
      const row = {
        foundItemId: item.id,
        withoutNotice: true,
        guardId: TEST_USERS.guard.id,
        status: 'APPROVED' as const,
        identityCheck: 'ISEP_CARD' as const,
      };
      await prisma.deskConfirmation.create({ data: row });

      await expect(
        prisma.deskConfirmation.create({ data: row }),
      ).rejects.toMatchObject({ code: 'P2002' });
      // Rejeições pode haver várias.
      await prisma.deskConfirmation.create({
        data: { ...row, status: 'REJECTED', rejectionReason: reason },
      });
    });
  });

  it('keeps the rules in the database too: a reason to reject, the identity to approve', async () => {
    const item = await newItem();
    const row = {
      foundItemId: item.id,
      withoutNotice: true,
      guardId: TEST_USERS.guard.id,
    };

    await expect(
      prisma.deskConfirmation.create({ data: { ...row, status: 'REJECTED' } }),
    ).rejects.toThrow(/desk_confirmations_reason_when_rejected/);
    await expect(
      prisma.deskConfirmation.create({ data: { ...row, status: 'APPROVED' } }),
    ).rejects.toThrow(/desk_confirmations_identity_when_approved/);
  });

  describe('refused requests', () => {
    let itemId: string;

    beforeAll(async () => {
      itemId = (await newItem()).id;
    });

    it.each([
      ['an approval without the identity check', { identityCheck: undefined }],
      ['an approval with a reason', { rejectionReason: 'Engano' }],
      [
        'a rejection without a reason',
        { result: 'REJECTED', identityCheck: undefined },
      ],
      ['the case code and the item together', { caseCode: 'TST-000000' }],
      ['neither the case code nor the item', { foundItemId: undefined }],
      ['an unknown result', { result: 'MAYBE' }],
      ['an unknown identity check', { identityCheck: 'PASSPORT' }],
      // Não há onde escrever o número do documento (US-21).
      ['the number of the document', { documentNumber: '12345678' }],
      ['an item id that is not a UUID', { foundItemId: 'not-a-uuid' }],
    ])('answers 400 to %s', async (_, change) => {
      await decide({ ...approval(itemId), ...change }).expect(400);
    });

    it('answers 400 to a lost report next to a case code, which already has one', async () => {
      const { caseCode } = await newCase();
      await decide({
        caseCode,
        lostReportId: randomUUID(),
        result: 'APPROVED',
        identityCheck: 'ISEP_CARD',
      }).expect(400);
    });

    it('answers 404 for a case code, an item or a lost report that does not exist', async () => {
      await decide({
        caseCode: 'NOPE-000',
        result: 'APPROVED',
        identityCheck: 'ISEP_CARD',
      }).expect(404);
      await decide(approval(randomUUID())).expect(404);
      await decide({ ...approval(itemId), lostReportId: randomUUID() }).expect(
        404,
      );
    });

    it('is only for guards: 401 without a session, 403 for members and admins', async () => {
      await request(app.getHttpServer())
        .post('/desk-confirmations')
        .send(approval(itemId))
        .expect(401);
      await decide(approval(itemId), 'member').expect(403);
      await decide(approval(itemId), 'admin').expect(403);
    });

    it('leaves the item and the table as they were', async () => {
      expect(await stateOf(itemId)).toMatchObject({ status: 'IN_CUSTODY' });
      expect(
        await prisma.deskConfirmation.count({ where: { foundItemId: itemId } }),
      ).toBe(0);
    });
  });
});
