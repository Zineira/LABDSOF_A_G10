import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { LostReportResolver } from '../src/cases/lost-report-resolver.js';
import {
  type ValidatedSuggestion,
  ValidatedSuggestions,
} from '../src/cases/validated-suggestions.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUser, TEST_USERS } from './support/auth.js';
import { newCaseCode } from './support/case-code.js';

type Who = 'guard' | 'member' | 'admin';

// As sugestões validadas são da F4 (US-14), que ainda não existe: um stub aponta cada
// código do caso para uma perda e um objeto reais. Na entrega (US-24), as sugestões (F4)
// e o estado da perda (F1) também são stubs, que registam as chamadas. O resto corre
// contra a base de dados.
describe('Desk confirmations (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const suggestions = new Map<string, ValidatedSuggestion>();
  const items: string[] = [];
  const reports: string[] = [];
  const closeSuggestions = vi.fn().mockResolvedValue(undefined);
  const resolveReport = vi.fn().mockResolvedValue(undefined);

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

  const handOver = (id: string, who: Who = 'guard') =>
    request(app.getHttpServer())
      .post(`/desk-confirmations/${id}/handover`)
      .set(asUser(app, who));

  /** Um objeto com a posse aprovada, sem aviso, à espera da entrega. */
  const approvedItem = async () => {
    const item = await newItem();
    const res = await decide(approval(item.id)).expect(201);
    return { item, confirmationId: res.body.id as string };
  };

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
        closeOnHandover: closeSuggestions,
      })
      .overrideProvider(LostReportResolver)
      .useValue({ resolve: resolveReport })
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

  describe('handover (US-24)', () => {
    const confirmationOf = (id: string) =>
      prisma.deskConfirmation.findUniqueOrThrow({ where: { id } });

    it('hands over an approved item: the item and the confirmation become «Entregue», with who and when', async () => {
      const { item, confirmationId } = await approvedItem();
      const approved = await stateOf(item.id);

      const res = await handOver(confirmationId).expect(201);

      expect(res.body).toMatchObject({
        id: confirmationId,
        foundItemId: item.id,
        withoutNotice: true,
        status: 'HANDED_OVER',
        identityCheck: 'ISEP_CARD',
        handedOverAt: expect.any(String),
      });
      expect(await stateOf(item.id)).toEqual({
        status: 'HANDED_OVER',
        version: approved.version + 1,
      });
      const stored = await confirmationOf(confirmationId);
      expect(stored.handedOverById).toBe(TEST_USERS.guard.id);
      expect(stored.handedOverAt).toBeInstanceOf(Date);
    });

    it('with notice: closes the suggestions of the case (F4) and resolves the lost report (F1)', async () => {
      const { caseCode, suggestionId, lostReportId, item } = await newCase();
      const res = await decide({
        caseCode,
        result: 'APPROVED',
        identityCheck: 'ID_DOCUMENT',
      }).expect(201);

      await handOver(res.body.id).expect(201);

      expect(closeSuggestions).toHaveBeenCalledWith(expect.anything(), {
        foundItemId: item.id,
        suggestionId,
      });
      expect(resolveReport).toHaveBeenCalledWith(
        expect.anything(),
        lostReportId,
      );
    });

    it('publishes ClaimDecided with the handover, with ids only', async () => {
      const { item, confirmationId } = await approvedItem();

      await handOver(confirmationId).expect(201);

      const rows = await prisma.outboxEvent.findMany({
        where: {
          type: 'ClaimDecided',
          payload: { path: ['deskConfirmationId'], equals: confirmationId },
        },
        orderBy: { createdAt: 'asc' },
      });
      expect(rows.map((row) => row.payload)).toEqual([
        expect.objectContaining({ status: 'APPROVED' }),
        {
          type: 'ClaimDecided',
          eventId: rows[1].id,
          occurredAt: expect.any(String),
          deskConfirmationId: confirmationId,
          foundItemId: item.id,
          lostReportId: null,
          suggestionId: null,
          caseCode: null,
          withoutNotice: true,
          status: 'HANDED_OVER',
        },
      ]);
      expect(JSON.stringify(rows[1].payload)).not.toContain(
        TEST_USERS.guard.id,
      );
    });

    it('changes nothing if another slice fails, and the handover can be tried again', async () => {
      const { item, confirmationId } = await approvedItem();
      closeSuggestions.mockRejectedValueOnce(new Error('F4 em baixo'));

      await handOver(confirmationId).expect(500);

      expect((await confirmationOf(confirmationId)).status).toBe('APPROVED');
      expect((await stateOf(item.id)).status).toBe('IN_CONFIRMATION');
      expect(
        await prisma.outboxEvent.count({
          where: {
            type: 'ClaimDecided',
            AND: [
              {
                payload: {
                  path: ['deskConfirmationId'],
                  equals: confirmationId,
                },
              },
              { payload: { path: ['status'], equals: 'HANDED_OVER' } },
            ],
          },
        }),
      ).toBe(0);

      await handOver(confirmationId).expect(201);
      expect((await stateOf(item.id)).status).toBe('HANDED_OVER');
    });

    it('answers 409 to a second handover and to a rejected confirmation', async () => {
      const { confirmationId } = await approvedItem();
      await handOver(confirmationId).expect(201);
      await handOver(confirmationId).expect(409);

      const rejected = await newItem();
      const res = await decide(rejection(rejected.id)).expect(201);
      await handOver(res.body.id).expect(409);
      expect((await stateOf(rejected.id)).status).toBe('IN_CUSTODY');
    });

    it('lets only one of two handovers at the same time through', async () => {
      const { item, confirmationId } = await approvedItem();

      const results = await Promise.all([
        handOver(confirmationId),
        handOver(confirmationId),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect((await stateOf(item.id)).status).toBe('HANDED_OVER');
    });

    it('answers 404 for a confirmation that does not exist and 400 for an id that is not a UUID', async () => {
      await handOver(randomUUID()).expect(404);
      await handOver('not-a-uuid').expect(400);
    });

    it('is only for guards: 401 without a session, 403 for members and admins', async () => {
      const { item, confirmationId } = await approvedItem();

      await request(app.getHttpServer())
        .post(`/desk-confirmations/${confirmationId}/handover`)
        .expect(401);
      await handOver(confirmationId, 'member').expect(403);
      await handOver(confirmationId, 'admin').expect(403);
      expect((await stateOf(item.id)).status).toBe('IN_CONFIRMATION');
    });

    it('shows the approval in the case while the handover is missing', async () => {
      const item = await newItem();
      const openCase = () =>
        request(app.getHttpServer())
          .get(`/cases/without-notice/${item.id}`)
          .set(asUser(app, 'guard'))
          .expect(200);

      expect((await openCase()).body.approval).toBeNull();

      const res = await decide(approval(item.id)).expect(201);
      expect((await openCase()).body.approval).toEqual({
        id: res.body.id,
        caseCode: null,
        withoutNotice: true,
        identityCheck: 'ISEP_CARD',
        createdAt: res.body.createdAt,
      });

      await handOver(res.body.id).expect(201);
      expect((await openCase()).body.approval).toBeNull();
    });
  });
});
