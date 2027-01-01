import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createEvent } from '../src/events/event.js';
import type { Prisma } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ANONYMIZED } from '../src/privacy/anonymized.js';
import type { MatchSuggested } from '../src/suggestions/match-suggested.js';
import { SuggestionsService } from '../src/suggestions/suggestions.service.js';
import { asUser, asUserId, TEST_USERS } from './support/auth.js';
import { newCaseCode } from './support/case-code.js';

// Ver, exportar e apagar os meus dados (US-04). Cada teste cria a sua pessoa: apagar os
// dados dos utilizadores de teste estragava os outros ficheiros.
describe('My data (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const users: string[] = [];
  const reports: string[] = [];
  const items: string[] = [];

  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.notification.deleteMany({
      where: { recipientId: { in: users } },
    });
    await prisma.deskConfirmation.deleteMany({
      where: { foundItemId: { in: items } },
    });
    await prisma.matchSuggestion.deleteMany({
      where: { lostReportId: { in: reports } },
    });
    await prisma.foundItem.deleteMany({ where: { id: { in: items } } });
    await prisma.lostItemReport.deleteMany({ where: { id: { in: reports } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await app.close();
  });

  async function newMember(emailNotifications = true) {
    const id = randomUUID();
    await prisma.user.create({
      data: {
        id,
        name: 'Ana Reis',
        email: `${id}@isep.test`,
        role: 'MEMBER',
        emailNotifications,
      },
    });
    users.push(id);
    return id;
  }

  async function newReport(
    ownerId: string,
    data: { locations?: string[] } = {},
  ) {
    const res = await api()
      .post('/lost-items')
      .set(asUserId(app, ownerId))
      .send({
        description: 'Mochila preta da Ana',
        details: 'Tem o meu nome por dentro',
        locations: data.locations ?? ['B201'],
        lostFrom: '2026-12-03T13:00:00.000Z',
        lostTo: '2026-12-03T17:00:00.000Z',
      })
      .expect(201);
    reports.push(res.body.id);
    return res.body.id as string;
  }

  async function newItem(
    data: Partial<Prisma.FoundItemUncheckedCreateInput> = {},
  ) {
    const row = await prisma.foundItem.create({
      data: {
        custodyCode: `DAD-${randomUUID().slice(0, 8)}`,
        categoryId: 'roupa',
        description: 'Mochila preta',
        location: 'B201',
        foundAt: new Date('2026-12-03T18:00:00.000Z'),
        custodyPointId: 'portaria-h',
        registeredById: TEST_USERS.guard.id,
        ...data,
      },
    });
    items.push(row.id);
    return row.id;
  }

  const decide = (
    lostReportId: string,
    foundItemId: string,
    data: Partial<Prisma.DeskConfirmationUncheckedCreateInput>,
  ) =>
    prisma.deskConfirmation.create({
      data: {
        lostReportId,
        foundItemId,
        caseCode: newCaseCode(),
        guardId: TEST_USERS.guard.id,
        status: 'APPROVED',
        withoutNotice: false,
        identityCheck: 'ISEP_CARD',
        ...data,
      },
    });

  const newNotice = (recipientId: string) =>
    prisma.notification.create({
      data: {
        recipientId,
        type: 'MATCH_FOUND',
        dedupKey: `my-data:${randomUUID()}`,
        subject: 'Possível correspondência',
        body: 'Mochila preta da Ana',
      },
    });

  const erase = (id: string) =>
    api().delete('/me/data').set(asUserId(app, id)).expect(200);

  const report = (id: string) =>
    prisma.lostItemReport.findUniqueOrThrow({ where: { id } });

  it('needs a session (401)', async () => {
    await api().get('/me/data').expect(401);
    await api().delete('/me/data').expect(401);
  });

  it('exports only the data of the person who asks', async () => {
    const ana = await newMember(false);
    const other = await newMember();
    const mine = await newReport(ana);
    await newReport(other);
    await newNotice(ana);
    await newNotice(other);
    await newItem({ handedInById: ana });

    const { body } = await api()
      .get('/me/data')
      .set(asUserId(app, ana))
      .expect(200);

    expect(body.account).toEqual({
      name: 'Ana Reis',
      email: `${ana}@isep.test`,
    });
    expect(body.lostReports).toHaveLength(1);
    expect(body.lostReports[0]).toMatchObject({
      id: mine,
      description: 'Mochila preta da Ana',
      details: 'Tem o meu nome por dentro',
    });
    expect(body.awaitingHandover).toEqual([]);
    expect(body.notifications).toHaveLength(1);
    expect(body.notificationPreferences).toEqual({ email: false });
    expect(body.handedInItems).toBe(1);
  });

  it('erases the owner and the text, and keeps status, dates and space codes', async () => {
    const ana = await newMember(false);
    const open = await newReport(ana, { locations: ['B201', 'ao pé do bar'] });
    const resolved = await newReport(ana);
    await prisma.lostItemReport.update({
      where: { id: resolved },
      data: { status: 'RESOLVED' },
    });
    await newNotice(ana);
    const handedIn = await newItem({ handedInById: ana });
    const before = await prisma.foundItem.findUniqueOrThrow({
      where: { id: handedIn },
    });

    const res = await erase(ana);

    expect(res.body).toEqual({ erasedReports: 2, keptReports: 0 });
    expect(await report(open)).toMatchObject({
      ownerId: null,
      status: 'CANCELLED',
      description: ANONYMIZED,
      details: null,
      locations: ['B201'],
      lostFrom: new Date('2026-12-03T13:00:00.000Z'),
    });
    expect(await report(resolved)).toMatchObject({
      ownerId: null,
      status: 'RESOLVED',
      description: ANONYMIZED,
    });
    expect(
      await prisma.notification.count({ where: { recipientId: ana } }),
    ).toBe(0);
    expect(
      await prisma.user.findUniqueOrThrow({ where: { id: ana } }),
    ).toMatchObject({ emailNotifications: true });
    // O objeto continua em custódia, e o prazo de retenção conta da mesma data.
    expect(
      await prisma.foundItem.findUniqueOrThrow({ where: { id: handedIn } }),
    ).toEqual({ ...before, handedInById: null });
  });

  it('asks the worker to erase its copy and leaves no event with the text', async () => {
    const ana = await newMember();
    const id = await newReport(ana);

    await erase(ana);

    const events = await prisma.outboxEvent.findMany({
      where: { payload: { path: ['lostReportId'], equals: id } },
    });
    expect(events.map((event) => event.type)).toEqual(['LostItemErased']);
    expect(JSON.stringify(events)).not.toContain('Mochila');
  });

  it('closes and anonymizes the suggestions and the rejections of the desk', async () => {
    const ana = await newMember();
    const id = await newReport(ana);
    const found = await newItem();
    await app.get(SuggestionsService).record(
      createEvent<MatchSuggested>({
        type: 'MatchSuggested',
        lostReportId: id,
        foundItemId: found,
        score: {
          value: 0.8,
          origin: 'RULES',
          version: 'rules-v1',
          explanation: 'palavras em comum: mochila, Ana',
        },
      }),
    );
    const rejection = await decide(id, found, {
      status: 'REJECTED',
      identityCheck: null,
      rejectionReason: 'A Ana não soube dizer a marca',
    });

    await erase(ana);

    expect(
      await prisma.matchSuggestion.findFirstOrThrow({
        where: { lostReportId: id },
      }),
    ).toMatchObject({ status: 'OBSOLETE', explanation: ANONYMIZED });
    expect(
      await prisma.deskConfirmation.findUniqueOrThrow({
        where: { id: rejection.id },
      }),
    ).toMatchObject({
      status: 'REJECTED',
      rejectionReason: ANONYMIZED,
      caseCode: null,
    });
  });

  it('keeps a loss approved at the desk until the handover, and erases the rest', async () => {
    const ana = await newMember();
    const waiting = await newReport(ana);
    const other = await newReport(ana);
    const confirmation = await decide(
      waiting,
      await newItem({ status: 'IN_CONFIRMATION' }),
      {},
    );

    const data = await api()
      .get('/me/data')
      .set(asUserId(app, ana))
      .expect(200);
    expect(data.body.awaitingHandover).toEqual([waiting]);

    const first = await erase(ana);
    expect(first.body).toEqual({ erasedReports: 1, keptReports: 1 });
    expect(await report(waiting)).toMatchObject({
      ownerId: ana,
      description: 'Mochila preta da Ana',
    });
    expect((await report(other)).ownerId).toBeNull();

    await api()
      .post(`/desk-confirmations/${confirmation.id}/handover`)
      .set(asUser(app, 'guard'))
      .expect(201);
    const second = await erase(ana);
    expect(second.body).toEqual({ erasedReports: 1, keptReports: 0 });
    expect(await report(waiting)).toMatchObject({
      ownerId: null,
      status: 'RESOLVED',
    });
  });

  it('does not touch the data of others, and can be repeated', async () => {
    const ana = await newMember();
    const other = await newMember();
    const theirs = await newReport(other);
    await newNotice(other);
    await newReport(ana);

    await erase(ana);
    const again = await erase(ana);

    expect(again.body).toEqual({ erasedReports: 0, keptReports: 0 });
    expect((await report(theirs)).ownerId).toBe(other);
    expect(
      await prisma.notification.count({ where: { recipientId: other } }),
    ).toBe(1);
  });
});
