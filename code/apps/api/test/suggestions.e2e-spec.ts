import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createEvent } from '../src/events/event.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { CASE_CODE_PATTERN } from '../src/suggestions/case-code.js';
import type { MatchSuggested } from '../src/suggestions/match-suggested.js';
import { SuggestionsService } from '../src/suggestions/suggestions.service.js';
import { asUser, TEST_USERS } from './support/auth.js';

describe('Match suggestions (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let suggestions: SuggestionsService;
  const lostIds: string[] = [];
  const foundIds: string[] = [];

  async function lostReport(description = 'Carregador branco de portátil') {
    const res = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({
        description,
        locations: ['B201'],
        lostFrom: '2026-12-01T08:00:00.000Z',
        lostTo: '2026-12-01T12:00:00.000Z',
        details: 'Tem o nome escrito a marcador',
      })
      .expect(201);
    lostIds.push(res.body.id);
    return res.body.id as string;
  }

  async function foundItem() {
    const res = await request(app.getHttpServer())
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

  /** O que o worker publica (US-12.2). */
  function suggested(lostReportId: string, foundItemId: string, value = 0.8) {
    return createEvent<MatchSuggested>({
      type: 'MatchSuggested',
      lostReportId,
      foundItemId,
      score: {
        value,
        origin: 'RULES',
        version: 'rules-v1',
        explanation:
          'mesma categoria; mesma sala; palavras em comum: carregador, branco',
      },
    });
  }

  async function idOf(lostReportId: string, foundItemId: string) {
    const row = await prisma.matchSuggestion.findUniqueOrThrow({
      where: { lostReportId_foundItemId: { lostReportId, foundItemId } },
    });
    return row.id;
  }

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
    await prisma.matchSuggestion.deleteMany({
      where: { foundItemId: { in: foundIds } },
    });
    await prisma.foundItem.deleteMany({ where: { id: { in: foundIds } } });
    await prisma.lostItemReport.deleteMany({ where: { id: { in: lostIds } } });
    await app.close();
  });

  it('puts the suggestion in the guard queue without the owner identity or private details', async () => {
    const lost = await lostReport();
    const found = await foundItem();
    await suggestions.record(suggested(lost, found));

    const res = await api()
      .get('/match-suggestions')
      .set(asUser(app, 'guard'))
      .expect(200);
    const view = res.body.find(
      (s: { lostReport: { id: string } }) => s.lostReport.id === lost,
    );

    expect(view).toMatchObject({
      score: { value: 0.8, origin: 'RULES', version: 'rules-v1' },
      withoutAi: true,
      status: 'PROPOSED',
      lostReport: {
        description: 'Carregador branco de portátil',
        additionalDescription: 'Tem o nome escrito a marcador',
        locations: ['B201'],
        approximateLocation: false,
        lostBetween: {
          from: '2026-12-01T08:00:00.000Z',
          to: '2026-12-01T12:00:00.000Z',
        },
      },
      foundItem: {
        id: found,
        dropOffPoint: { id: 'bloco-b' },
        category: 'carregadores',
      },
    });
    const text = JSON.stringify(view);
    expect(text).not.toContain('Autocolante azul');
    expect(text).not.toContain(TEST_USERS.member.name);
  });

  it('does not show the queue to members (403)', async () => {
    await api()
      .get('/match-suggestions')
      .set(asUser(app, 'member'))
      .expect(403);
  });

  it('records the same pair only once', async () => {
    const lost = await lostReport();
    const found = await foundItem();
    await suggestions.record(suggested(lost, found));
    await suggestions.record(suggested(lost, found, 0.9));

    expect(
      await prisma.matchSuggestion.count({
        where: { lostReportId: lost, foundItemId: found },
      }),
    ).toBe(1);
  });

  it('validating creates the case code and publishes SuggestionValidated through the outbox', async () => {
    const lost = await lostReport();
    const found = await foundItem();
    await suggestions.record(suggested(lost, found));
    const id = await idOf(lost, found);

    const res = await api()
      .post(`/match-suggestions/${id}/validate`)
      .set(asUser(app, 'guard'))
      .expect(200);

    expect(res.body).toMatchObject({
      id,
      status: 'VALIDATED',
      caseCode: expect.stringMatching(CASE_CODE_PATTERN),
    });
    const events = await prisma.outboxEvent.findMany({
      where: { type: 'SuggestionValidated' },
    });
    const event = events.find(
      (row) => (row.payload as { suggestionId?: string }).suggestionId === id,
    );
    expect(event?.payload).toMatchObject({
      suggestionId: id,
      lostReportId: lost,
      foundItemId: found,
      caseCode: res.body.caseCode,
      dropOffPoint: { name: 'Bloco B', openingHours: expect.any(String) },
    });
    const stored = await prisma.matchSuggestion.findUniqueOrThrow({
      where: { id },
    });
    expect(stored.decidedById).toBe(TEST_USERS.guard.id);
  });

  it('refuses to decide the same suggestion twice (409)', async () => {
    const lost = await lostReport();
    const found = await foundItem();
    await suggestions.record(suggested(lost, found));
    const id = await idOf(lost, found);

    await api()
      .post(`/match-suggestions/${id}/validate`)
      .set(asUser(app, 'guard'))
      .expect(200);
    await api()
      .post(`/match-suggestions/${id}/validate`)
      .set(asUser(app, 'guard'))
      .expect(409);
    await api()
      .post(`/match-suggestions/${id}/reject`)
      .set(asUser(app, 'guard'))
      .send({ reason: 'Cor diferente' })
      .expect(409);
  });

  it('only one owner is told per found item', async () => {
    const found = await foundItem();
    const first = await lostReport('Carregador branco');
    const second = await lostReport('Carregador de portátil branco');
    await suggestions.record(suggested(first, found));
    await suggestions.record(suggested(second, found));

    await api()
      .post(`/match-suggestions/${await idOf(first, found)}/validate`)
      .set(asUser(app, 'guard'))
      .expect(200);
    await api()
      .post(`/match-suggestions/${await idOf(second, found)}/validate`)
      .set(asUser(app, 'guard'))
      .expect(409);
  });

  it('only one owner is told when two guards validate at the same time', async () => {
    const found = await foundItem();
    const first = await lostReport('Carregador branco');
    const second = await lostReport('Carregador de portátil branco');
    await suggestions.record(suggested(first, found));
    await suggestions.record(suggested(second, found));
    const ids = [await idOf(first, found), await idOf(second, found)];

    const statuses = await Promise.all(
      ids.map(
        async (id) =>
          (
            await api()
              .post(`/match-suggestions/${id}/validate`)
              .set(asUser(app, 'guard'))
          ).status,
      ),
    );

    expect(statuses.sort()).toEqual([200, 409]);
    expect(
      await prisma.matchSuggestion.count({
        where: { foundItemId: found, status: 'VALIDATED' },
      }),
    ).toBe(1);
  });

  it('rejecting needs a reason', async () => {
    const lost = await lostReport();
    const found = await foundItem();
    await suggestions.record(suggested(lost, found));
    const id = await idOf(lost, found);

    for (const body of [{}, { reason: '   ' }, { reason: 'x'.repeat(501) }]) {
      await api()
        .post(`/match-suggestions/${id}/reject`)
        .set(asUser(app, 'guard'))
        .send(body)
        .expect(400);
    }
    const stored = await prisma.matchSuggestion.findUniqueOrThrow({
      where: { id },
    });
    expect(stored.status).toBe('PROPOSED');
  });

  it('rejecting keeps the reason for the AI evaluation and tells no one', async () => {
    const lost = await lostReport();
    const found = await foundItem();
    await suggestions.record(suggested(lost, found));
    const id = await idOf(lost, found);
    const before = await prisma.outboxEvent.count({
      where: { type: 'SuggestionValidated' },
    });

    await api()
      .post(`/match-suggestions/${id}/reject`)
      .set(asUser(app, 'guard'))
      .send({ reason: 'Cor diferente' })
      .expect(204);

    const stored = await prisma.matchSuggestion.findUniqueOrThrow({
      where: { id },
    });
    expect(stored).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'Cor diferente',
    });
    expect(
      await prisma.outboxEvent.count({
        where: { type: 'SuggestionValidated' },
      }),
    ).toBe(before);
  });

  it('answers 404 for an unknown suggestion', async () => {
    await api()
      .post('/match-suggestions/00000000-0000-4000-8000-00000000abcd/validate')
      .set(asUser(app, 'guard'))
      .expect(404);
  });

  it('sends an invalid MatchSuggested to the dead-letter queue instead of storing it', async () => {
    const event = suggested(await lostReport(), await foundItem(), 7);
    await expect(suggestions.record(event)).rejects.toThrow('inválido');
  });
});
