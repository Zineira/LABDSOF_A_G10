import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createEvent } from '../src/events/event.js';
import type { Prisma } from '../src/generated/prisma/client.js';
import { matchDedupKey } from '../src/notifications/match-notifications.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ANONYMIZED } from '../src/privacy/anonymized.js';
import { RetentionService } from '../src/retention/retention.service.js';
import type { MatchSuggested } from '../src/suggestions/match-suggested.js';
import { SuggestionsService } from '../src/suggestions/suggestions.service.js';
import { asUser, TEST_USERS } from './support/auth.js';
import { newCaseCode } from './support/case-code.js';
import { jpeg } from './support/photos.js';

// Os prazos de retenção (US-25) contra a base de dados, com os valores por omissão. Cada
// teste cria linhas com datas antigas; as dos outros testes são de hoje e não expiram.
describe('Retention (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let retention: RetentionService;
  const items: string[] = [];
  const reports: string[] = [];

  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    retention = app.get(RetentionService);
  });

  afterAll(async () => {
    const suggestions = await prisma.matchSuggestion.findMany({
      where: { lostReportId: { in: reports } },
      select: { id: true },
    });
    await prisma.notification.deleteMany({
      where: { dedupKey: { in: suggestions.map((s) => matchDedupKey(s.id)) } },
    });
    await prisma.matchSuggestion.deleteMany({
      where: { lostReportId: { in: reports } },
    });
    await prisma.deskConfirmation.deleteMany({
      where: { foundItemId: { in: items } },
    });
    await prisma.foundItem.deleteMany({ where: { id: { in: items } } });
    await prisma.lostItemReport.deleteMany({ where: { id: { in: reports } } });
    await app.close();
  });

  const newItem = async (
    data: Partial<Prisma.FoundItemUncheckedCreateInput>,
  ) => {
    const row = await prisma.foundItem.create({
      data: {
        custodyCode: `RET-${randomUUID().slice(0, 8)}`,
        categoryId: 'roupa',
        description: 'Casaco preto',
        location: 'B201',
        privateMarks: 'Etiqueta com o nome Marta',
        privateContents: 'Um recibo no bolso',
        foundAt: daysAgo(200),
        custodyPointId: 'portaria-h',
        registeredById: TEST_USERS.guard.id,
        handedInById: TEST_USERS.otherMember.id,
        ...data,
      },
    });
    items.push(row.id);
    return row.id;
  };

  const newReport = async (
    data: Partial<Prisma.LostItemReportUncheckedCreateInput>,
  ) => {
    const row = await prisma.lostItemReport.create({
      data: {
        ownerId: TEST_USERS.member.id,
        description: 'Casaco preto da Marta',
        details: 'Tem o meu nome na etiqueta',
        locations: ['ao pé do bar'],
        lostFrom: daysAgo(200),
        lostTo: daysAgo(200),
        ...data,
      },
    });
    reports.push(row.id);
    return row.id;
  };

  const newSuggestion = async (
    lostReportId: string,
    foundItemId: string,
    data: Partial<Prisma.MatchSuggestionUncheckedCreateInput> = {},
  ) => {
    const row = await prisma.matchSuggestion.create({
      data: {
        lostReportId,
        foundItemId,
        scoreValue: 0.8,
        scoreOrigin: 'RULES',
        scoreVersion: 'teste',
        explanation: 'Os dois falam do casaco da Marta',
        ...data,
      },
    });
    return row.id;
  };

  const itemOf = (id: string) =>
    prisma.foundItem.findUniqueOrThrow({ where: { id } });
  const reportOf = (id: string) =>
    prisma.lostItemReport.findUniqueOrThrow({ where: { id } });
  const suggestionOf = (id: string) =>
    prisma.matchSuggestion.findUniqueOrThrow({ where: { id } });
  const addPhoto = (foundItemId: string) =>
    prisma.foundItemPhoto.create({
      data: {
        foundItemId,
        contentType: 'image/jpeg',
        data: new Uint8Array(jpeg()),
        size: jpeg().length,
        addedById: TEST_USERS.guard.id,
      },
    });
  const photosOf = (foundItemId: string) =>
    prisma.foundItemPhoto.count({ where: { foundItemId } });

  it('marks unclaimed items for donation or discard, without the private details', async () => {
    const coat = await newItem({ createdAt: daysAgo(181) });
    const keys = await newItem({
      createdAt: daysAgo(181),
      categoryId: 'chaves',
    });
    const recent = await newItem({ createdAt: daysAgo(179) });

    await retention.run();

    expect(await itemOf(coat)).toMatchObject({
      status: 'DONATED',
      version: 1,
      privateMarks: null,
      privateContents: null,
      // O vigilante ainda precisa de o encontrar na prateleira.
      description: 'Casaco preto',
    });
    expect((await itemOf(keys)).status).toBe('DISCARDED');
    expect(await itemOf(recent)).toMatchObject({
      status: 'IN_CUSTODY',
      privateMarks: 'Etiqueta com o nome Marta',
    });
  });

  it('deletes the photos with the private details, when the period ends or the case is closed (US-08.2)', async () => {
    const unclaimed = await newItem({ createdAt: daysAgo(181) });
    const closed = await newItem({
      createdAt: daysAgo(120),
      status: 'HANDED_OVER',
      updatedAt: daysAgo(91),
    });
    const recent = await newItem({ createdAt: daysAgo(179) });
    for (const id of [unclaimed, closed, recent]) await addPhoto(id);

    await retention.run();

    expect(await photosOf(unclaimed)).toBe(0);
    expect(await photosOf(closed)).toBe(0);
    expect(await photosOf(recent)).toBe(1);
  });

  it('waits for an owner who was told recently, and gives up on an old notice', async () => {
    const [waiting, forgotten] = [
      await newItem({ createdAt: daysAgo(200) }),
      await newItem({ createdAt: daysAgo(200) }),
    ];
    const validated = async (foundItemId: string, days: number) => {
      const caseCode = newCaseCode();
      const report = await newReport({
        createdAt: daysAgo(60),
        status: 'POSSIBLE_MATCH',
        caseCode,
        dropOffPointName: 'Portaria H',
        dropOffPointHours: '24 h',
      });
      const suggestion = await newSuggestion(report, foundItemId, {
        status: 'VALIDATED',
        caseCode,
        decidedAt: daysAgo(days),
      });
      return { report, suggestion };
    };
    const recent = await validated(waiting, 5);
    const old = await validated(forgotten, 40);

    await retention.run();

    expect((await itemOf(waiting)).status).toBe('IN_CUSTODY');
    expect((await reportOf(recent.report)).status).toBe('POSSIBLE_MATCH');

    expect((await itemOf(forgotten)).status).toBe('DONATED');
    expect((await suggestionOf(old.suggestion)).status).toBe('OBSOLETE');
    expect(await reportOf(old.report)).toMatchObject({
      status: 'OPEN',
      caseCode: null,
      dropOffPointName: null,
    });
  });

  it('expires open reports after the period', async () => {
    const old = await newReport({ createdAt: daysAgo(181) });
    const recent = await newReport({ createdAt: daysAgo(179) });
    const item = await newItem({ createdAt: daysAgo(10) });
    const suggestion = await newSuggestion(old, item);

    await retention.run();

    expect((await reportOf(old)).status).toBe('EXPIRED');
    expect((await suggestionOf(suggestion)).status).toBe('OBSOLETE');
    expect((await reportOf(recent)).status).toBe('OPEN');
  });

  it('keeps an expired report out of the queue when the worker suggests it again', async () => {
    const expired = await newReport({ createdAt: daysAgo(181) });
    const open = await newReport({ createdAt: daysAgo(10) });
    const item = await newItem({ createdAt: daysAgo(10) });
    await retention.run();
    expect((await reportOf(expired)).status).toBe('EXPIRED');

    // O worker ainda tem a cópia da perda e sugere-a para um objeto novo.
    const suggestions = app.get(SuggestionsService);
    for (const lostReportId of [expired, open]) {
      await suggestions.record(
        createEvent<MatchSuggested>({
          type: 'MatchSuggested',
          lostReportId,
          foundItemId: item,
          score: {
            value: 0.8,
            origin: 'RULES',
            version: 'teste',
            explanation: 'mesma categoria',
          },
        }),
      );
    }

    expect(
      await prisma.matchSuggestion.count({ where: { lostReportId: expired } }),
    ).toBe(0);
    expect(
      await prisma.matchSuggestion.count({ where: { lostReportId: open } }),
    ).toBe(1);
  });

  it('neither shows nor validates a suggestion whose report closed meanwhile', async () => {
    // A sugestão entrou no mesmo instante em que a perda fechou.
    const report = await newReport({ status: 'EXPIRED' });
    const item = await newItem({ createdAt: daysAgo(10) });
    const suggestion = await newSuggestion(report, item);
    const guard = asUser(app, 'guard');

    const queue = await request(app.getHttpServer())
      .get('/match-suggestions')
      .set(guard)
      .expect(200);
    expect(queue.body.map((s: { id: string }) => s.id)).not.toContain(
      suggestion,
    );
    await request(app.getHttpServer())
      .post(`/match-suggestions/${suggestion}/validate`)
      .set(guard)
      .expect(409);
    expect((await suggestionOf(suggestion)).status).toBe('PROPOSED');
  });

  it('expires a possible match whose item went to someone else, but not one still waiting', async () => {
    const possibleMatch = {
      createdAt: daysAgo(181),
      status: 'POSSIBLE_MATCH',
    } as const;
    const lostIt = await newReport({
      ...possibleMatch,
      caseCode: newCaseCode(),
    });
    const waiting = await newReport({
      ...possibleMatch,
      caseCode: newCaseCode(),
    });
    const handedOver = await newItem({
      createdAt: daysAgo(20),
      status: 'HANDED_OVER',
    });
    const inCustody = await newItem({ createdAt: daysAgo(20) });
    await newSuggestion(lostIt, handedOver, { status: 'OBSOLETE' });
    await newSuggestion(waiting, inCustody, {
      status: 'VALIDATED',
      caseCode: newCaseCode(),
      decidedAt: daysAgo(10),
    });

    await retention.run();

    expect((await reportOf(lostIt)).status).toBe('EXPIRED');
    expect((await reportOf(waiting)).status).toBe('POSSIBLE_MATCH');
  });

  it('anonymizes a closed case everywhere, and keeps what the statistics need', async () => {
    const closed = daysAgo(91);
    const item = await newItem({
      createdAt: daysAgo(120),
      status: 'HANDED_OVER',
      updatedAt: closed,
    });
    const report = await newReport({
      createdAt: daysAgo(120),
      status: 'RESOLVED',
      updatedAt: closed,
    });
    const suggestion = await newSuggestion(report, item, {
      status: 'CONFIRMED',
      caseCode: newCaseCode(),
    });
    await prisma.notification.create({
      data: {
        recipientId: TEST_USERS.member.id,
        type: 'MATCH_FOUND',
        dedupKey: matchDedupKey(suggestion),
        subject: 'Pode haver uma correspondência',
        body: 'O casaco preto da Marta',
      },
    });
    const base = {
      foundItemId: item,
      lostReportId: report,
      withoutNotice: false,
      guardId: TEST_USERS.guard.id,
      caseCode: 'ANTIGO',
      createdAt: closed,
      updatedAt: closed,
    };
    const handover = await prisma.deskConfirmation.create({
      data: {
        ...base,
        status: 'HANDED_OVER',
        identityCheck: 'ISEP_CARD',
        handedOverAt: closed,
      },
    });
    const rejection = await prisma.deskConfirmation.create({
      data: {
        ...base,
        status: 'REJECTED',
        rejectionReason: 'O João disse que era azul',
      },
    });

    await retention.run();

    expect(await reportOf(report)).toMatchObject({
      status: 'RESOLVED',
      ownerId: null,
      description: ANONYMIZED,
      details: null,
      locations: [],
    });
    expect(await itemOf(item)).toMatchObject({
      status: 'HANDED_OVER',
      categoryId: 'roupa',
      description: ANONYMIZED,
      privateMarks: null,
      handedInById: null,
    });
    expect(await suggestionOf(suggestion)).toMatchObject({
      status: 'CONFIRMED',
      scoreValue: 0.8,
      explanation: ANONYMIZED,
      caseCode: null,
    });
    expect(
      await prisma.notification.count({
        where: { dedupKey: matchDedupKey(suggestion) },
      }),
    ).toBe(0);
    const confirmation = (id: string) =>
      prisma.deskConfirmation.findUniqueOrThrow({ where: { id } });
    expect(await confirmation(handover.id)).toMatchObject({
      status: 'HANDED_OVER',
      caseCode: null,
      handedOverAt: closed,
    });
    expect(await confirmation(rejection.id)).toMatchObject({
      rejectionReason: ANONYMIZED,
      caseCode: null,
    });
  });

  it('keeps the space codes of an anonymized report, and drops the free text', async () => {
    const closed = { status: 'CANCELLED', updatedAt: daysAgo(91) } as const;
    const mixed = await newReport({
      ...closed,
      locations: ['B201', 'ao pé do bar', 'H-PORTARIA', 'B', 'sala da Marta'],
    });
    const codes = await newReport({ ...closed, locations: ['F501', 'E101'] });

    await retention.run();

    expect((await reportOf(mixed)).locations).toEqual([
      'B201',
      'H-PORTARIA',
      'B',
    ]);
    expect(await reportOf(codes)).toMatchObject({
      description: ANONYMIZED,
      locations: ['F501', 'E101'],
    });
  });

  it('does not touch a case closed recently, nor handle the same case twice', async () => {
    const recent = await newReport({
      createdAt: daysAgo(120),
      status: 'RESOLVED',
      updatedAt: daysAgo(89),
    });
    const old = await newReport({
      createdAt: daysAgo(120),
      status: 'CANCELLED',
      updatedAt: daysAgo(91),
    });

    const first = await retention.run();
    const second = await retention.run();

    expect((await reportOf(recent)).description).toBe('Casaco preto da Marta');
    expect((await reportOf(old)).description).toBe(ANONYMIZED);
    expect(first.anonymizedReports).toBe(1);
    expect(Object.values(second).every((count) => count === 0)).toBe(true);
  });
});
