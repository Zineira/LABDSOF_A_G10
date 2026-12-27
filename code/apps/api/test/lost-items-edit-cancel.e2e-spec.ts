import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createEvent } from '../src/events/event.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import type { MatchSuggested } from '../src/suggestions/match-suggested.js';
import { SuggestionsService } from '../src/suggestions/suggestions.service.js';
import { asUser, TEST_USERS } from './support/auth.js';

// Editar ou cancelar uma perda (US-07).

const form = (description: string) => ({
  description,
  locations: ['B201'],
  lostFrom: '2026-12-01T08:00:00.000Z',
  lostTo: '2026-12-01T12:00:00.000Z',
});

describe('Edit and cancel a lost report (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let suggestions: SuggestionsService;
  const lostIds: string[] = [];
  const foundIds: string[] = [];

  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    suggestions = app.get(SuggestionsService);
  });

  afterAll(async () => {
    await prisma.deskConfirmation.deleteMany({
      where: { foundItemId: { in: foundIds } },
    });
    await prisma.matchSuggestion.deleteMany({
      where: { foundItemId: { in: foundIds } },
    });
    await prisma.foundItem.deleteMany({ where: { id: { in: foundIds } } });
    await prisma.lostItemReport.deleteMany({ where: { id: { in: lostIds } } });
    await app.close();
  });

  async function lostReport(description = 'Carregador branco') {
    const res = await api()
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send(form(description))
      .expect(201);
    lostIds.push(res.body.id);
    return res.body.id as string;
  }

  async function foundItem() {
    const res = await api()
      .post('/found-items')
      .set(asUser(app, 'guard'))
      .send({
        category: 'carregadores',
        description: 'Carregador branco',
        location: 'B201',
        foundAt: '2026-12-01T10:30:00.000Z',
        dropOffPointId: 'bloco-b',
        privateDetails: { marks: 'Autocolante azul no cabo' },
      })
      .expect(201);
    foundIds.push(res.body.id);
    return res.body.id as string;
  }

  const suggest = (lostReportId: string, foundItemId: string, value = 0.8) =>
    suggestions.record(
      createEvent<MatchSuggested>({
        type: 'MatchSuggested',
        lostReportId,
        foundItemId,
        score: {
          value,
          origin: 'RULES',
          version: 'rules-v1',
          explanation: 'mesma categoria; mesma sala',
        },
      }),
    );

  const suggestionOf = (lostReportId: string, foundItemId: string) =>
    prisma.matchSuggestion.findUnique({
      where: { lostReportId_foundItemId: { lostReportId, foundItemId } },
    });

  async function validate(lostReportId: string, foundItemId: string) {
    const suggestion = await suggestionOf(lostReportId, foundItemId);
    const res = await api()
      .post(`/match-suggestions/${suggestion!.id}/validate`)
      .set(asUser(app, 'guard'))
      .expect(200);
    return res.body.caseCode as string;
  }

  async function queuedReports() {
    const res = await api()
      .get('/match-suggestions')
      .set(asUser(app, 'guard'))
      .expect(200);
    return (res.body as { lostReport: { id: string } }[]).map(
      (s) => s.lostReport.id,
    );
  }

  const edit = (id: string, who: 'member' | 'otherMember' | 'guard') =>
    api()
      .patch(`/lost-items/${id}`)
      .set(asUser(app, who))
      .send({ ...form('Carregador branco com autocolante'), details: 'USB-C' });

  const cancel = (id: string, who: 'member' | 'otherMember' | 'guard') =>
    api().post(`/lost-items/${id}/cancel`).set(asUser(app, who));

  it('edits an open report and publishes LostItemReported again', async () => {
    const id = await lostReport();

    const res = await edit(id, 'member').expect(200);

    expect(res.body).toMatchObject({
      id,
      status: 'OPEN',
      description: 'Carregador branco com autocolante',
      details: 'USB-C',
    });
    const published = await prisma.outboxEvent.count({
      where: {
        type: 'LostItemReported',
        payload: { path: ['lostReportId'], equals: id },
      },
    });
    expect(published).toBe(2);
  });

  it('refreshes the score of a pending suggestion, but not of a decided one', async () => {
    const id = await lostReport();
    const pending = await foundItem();
    const decided = await foundItem();
    await suggest(id, pending);
    await suggest(id, decided);
    await validate(id, decided);

    await suggest(id, pending, 0.95);
    await suggest(id, decided, 0.95);

    expect((await suggestionOf(id, pending))?.scoreValue).toBe(0.95);
    expect(await suggestionOf(id, decided)).toMatchObject({
      status: 'VALIDATED',
      scoreValue: 0.8,
    });
  });

  it('refuses to edit: others (404), not open (409), invalid (400)', async () => {
    const id = await lostReport();

    await edit(id, 'otherMember').expect(404);
    await edit(id, 'guard').expect(404);
    await edit(randomUUID(), 'member').expect(404);
    await api()
      .patch(`/lost-items/${id}`)
      .set(asUser(app, 'member'))
      .send({ description: '' })
      .expect(400);

    await prisma.lostItemReport.update({
      where: { id },
      data: { status: 'POSSIBLE_MATCH' },
    });
    await edit(id, 'member').expect(409);
  });

  it('cancels: the suggestion leaves the queue and new ones are ignored', async () => {
    const id = await lostReport();
    const found = await foundItem();
    await suggest(id, found);
    expect(await queuedReports()).toContain(id);

    const res = await cancel(id, 'member').expect(200);

    expect(res.body).toMatchObject({ id, status: 'CANCELLED' });
    expect((await suggestionOf(id, found))?.status).toBe('OBSOLETE');
    expect(await queuedReports()).not.toContain(id);

    const later = await foundItem();
    await suggest(id, later);
    expect(await suggestionOf(id, later)).toBeNull();
  });

  it('closes a validated case and frees the item for another person', async () => {
    const id = await lostReport();
    const other = await lostReport('Carregador branco da Sara');
    const found = await foundItem();
    await suggest(id, found);
    await suggest(other, found);
    const caseCode = await validate(id, found);

    await cancel(id, 'member').expect(200);

    await api().get(`/cases/${caseCode}`).set(asUser(app, 'guard')).expect(404);
    await validate(other, found);
  });

  it('refuses to cancel: others (404), closed (409), approved at the desk (409)', async () => {
    const id = await lostReport();
    await cancel(id, 'otherMember').expect(404);
    await cancel(id, 'guard').expect(404);

    const found = await foundItem();
    await suggest(id, found);
    await prisma.deskConfirmation.create({
      data: {
        lostReportId: id,
        foundItemId: found,
        caseCode: `CASO-${randomUUID().slice(0, 8)}`,
        guardId: TEST_USERS.guard.id,
        status: 'APPROVED',
        withoutNotice: false,
        identityCheck: 'ISEP_CARD',
      },
    });
    await cancel(id, 'member').expect(409);
    // Nada mudou: a perda continua aberta e a sugestão por decidir.
    const report = await prisma.lostItemReport.findUniqueOrThrow({
      where: { id },
    });
    expect(report.status).toBe('OPEN');
    expect((await suggestionOf(id, found))?.status).toBe('PROPOSED');

    for (const status of ['RESOLVED', 'CANCELLED', 'EXPIRED'] as const) {
      await prisma.lostItemReport.update({ where: { id }, data: { status } });
      await cancel(id, 'member').expect(409);
    }
  });
});
