import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createEvent } from '../src/events/event.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import type { MatchSuggested } from '../src/suggestions/match-suggested.js';
import { SuggestionsService } from '../src/suggestions/suggestions.service.js';
import { asUser, TEST_USERS } from './support/auth.js';

// A jornada principal, da perda à entrega, pelas cinco fatias e sem stubs (EN-09):
// a Marta regista a perda (F1), o vigilante regista o objeto (F2), a correspondência
// sugere o par (F4), o vigilante valida-a, a Marta recebe o aviso (F5) e vê a
// possível correspondência (F1), e no balcão o vigilante confirma a posse e entrega o
// objeto (F3). No fim, a perda fica resolvida e o objeto entregue.
//
// O worker não corre nos e2e da api: a sugestão entra como o worker a publica
// (`MatchSuggested`), pelo mesmo serviço que a recebe do broker.
// Os eventos seguem pelo outbox e pelo bus (RabbitMQ no CI, em memória sem
// `RABBITMQ_URL`), por isso os passos assíncronos esperam pelo resultado.

/** Espera até a verificação dar um valor, ou falha ao fim de `ms`. */
async function until<T>(
  check: () => Promise<T | undefined | null | false>,
  what: string,
  ms = 10_000,
): Promise<T> {
  const deadline = Date.now() + ms;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > deadline)
      throw new Error(`Não aconteceu a tempo: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

type MyLostReport = {
  id: string;
  status: string;
  caseCode: string | null;
  dropOffPoint: { name: string; openingHours: string } | null;
};

describe('Main journey, from the lost report to the handover (e2e, EN-09)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const lostIds: string[] = [];
  const foundIds: string[] = [];
  const suggestionIds: string[] = [];

  const api = () => request(app.getHttpServer());
  const member = () => asUser(app, 'member');
  const guard = () => asUser(app, 'guard');

  async function myReport(id: string) {
    const res = await api().get('/me/lost-items').set(member()).expect(200);
    return (res.body as MyLostReport[]).find((report) => report.id === id);
  }

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    // Os eventos que a jornada pôs no outbox, para não se acumularem entre execuções.
    await prisma.outboxEvent.deleteMany({
      where: {
        OR: [
          ...lostIds.map((id) => ({
            payload: { path: ['lostReportId'], equals: id },
          })),
          ...foundIds.map((id) => ({
            payload: { path: ['foundItemId'], equals: id },
          })),
        ],
      },
    });
    await prisma.notification.deleteMany({
      where: {
        dedupKey: { in: suggestionIds.map((id) => `MATCH_FOUND:${id}`) },
      },
    });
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

  it('takes a lost charger back to its owner', async () => {
    // 1. F1: a Marta regista a perda pelo formulário (US-31).
    const lost = await api()
      .post('/lost-items')
      .set(member())
      .send({
        description: 'Carregador branco de portátil',
        locations: ['B201'],
        lostFrom: '2026-12-01T08:00:00.000Z',
        lostTo: '2026-12-01T12:00:00.000Z',
        details: 'Tem o nome escrito a marcador',
      })
      .expect(201);
    const lostReportId = lost.body.id as string;
    lostIds.push(lostReportId);
    expect(await myReport(lostReportId)).toMatchObject({ status: 'OPEN' });
    const reported = await prisma.outboxEvent.findMany({
      where: {
        type: 'LostItemReported',
        payload: { path: ['lostReportId'], equals: lostReportId },
      },
    });
    expect(reported).toHaveLength(1);

    // 2. F2: o vigilante regista o objeto entregue na portaria (US-08).
    const found = await api()
      .post('/found-items')
      .set(guard())
      .send({
        category: 'carregadores',
        description: 'Carregador branco',
        location: 'B201',
        foundAt: '2026-12-01T10:30:00.000Z',
        dropOffPointId: 'bloco-b',
        privateDetails: { marks: 'Nome escrito a marcador' },
      })
      .expect(201);
    const foundItemId = found.body.id as string;
    foundIds.push(foundItemId);

    // 3. F4: a correspondência sugere o par (US-12, US-13) e o vigilante vê-o na fila,
    // sem a identidade da Marta (FB-01).
    await app.get(SuggestionsService).record(
      createEvent<MatchSuggested>({
        type: 'MatchSuggested',
        lostReportId,
        foundItemId,
        score: {
          value: 0.8,
          origin: 'RULES',
          version: 'rules-v1',
          explanation:
            'mesma categoria; mesma sala; palavras em comum: carregador, branco',
        },
      }),
    );
    const queue = await api()
      .get('/match-suggestions')
      .set(guard())
      .expect(200);
    const suggestion = (
      queue.body as { id: string; lostReport: { id: string } }[]
    ).find((s) => s.lostReport.id === lostReportId);
    expect(suggestion).toBeDefined();
    suggestionIds.push(suggestion!.id);
    expect(JSON.stringify(suggestion)).not.toContain(TEST_USERS.member.name);

    // 4. F4: o vigilante valida a sugestão (US-14) e nasce o código do caso.
    const validated = await api()
      .post(`/match-suggestions/${suggestion!.id}/validate`)
      .set(guard())
      .expect(200);
    const caseCode = validated.body.caseCode as string;
    expect(caseCode).toMatch(/^CASO-/);

    // 5. F5 e F1: a Marta recebe o aviso (US-17) e vê a possível correspondência, com o
    // código e o balcão, sem nada do objeto encontrado (US-06).
    const notice = await until(
      () =>
        prisma.notification.findFirst({
          where: { dedupKey: `MATCH_FOUND:${suggestion!.id}` },
        }),
      'o aviso à dona da perda',
    );
    expect(notice.recipientId).toBe(TEST_USERS.member.id);
    const inbox = await api()
      .get('/me/notifications')
      .set(member())
      .expect(200);
    expect((inbox.body as { id: string }[]).map((n) => n.id)).toContain(
      notice.id,
    );

    const possibleMatch = await until(async () => {
      const report = await myReport(lostReportId);
      return report?.status === 'POSSIBLE_MATCH' && report;
    }, 'a perda passar a «Possível correspondência»');
    expect(possibleMatch).toMatchObject({
      caseCode,
      dropOffPoint: { name: expect.any(String) },
    });
    expect(JSON.stringify(possibleMatch)).not.toContain(
      'Nome escrito a marcador',
    );

    // 6. F3: no balcão, o vigilante abre o caso pelo código do aviso e vê o nome da
    // dona, para confirmar a identidade (US-20).
    const opened = await api()
      .get(`/cases/${caseCode}`)
      .set(guard())
      .expect(200);
    expect(opened.body).toMatchObject({
      caseCode,
      withoutNotice: false,
      lostReport: { id: lostReportId, owner: { name: TEST_USERS.member.name } },
      foundItem: { id: foundItemId, status: 'IN_CUSTODY' },
    });

    // 7. F3: confirma a posse (US-21) e entrega o objeto (US-24).
    const approved = await api()
      .post('/desk-confirmations')
      .set(guard())
      .send({ caseCode, result: 'APPROVED', identityCheck: 'ISEP_CARD' })
      .expect(201);
    await api()
      .post(`/desk-confirmations/${approved.body.id}/handover`)
      .set(guard())
      .expect(201);

    // 8. No fim: a perda está resolvida, o objeto entregue e a sugestão confirmada.
    expect(await myReport(lostReportId)).toMatchObject({
      status: 'RESOLVED',
      caseCode: null,
      dropOffPoint: null,
    });
    const item = await api()
      .get(`/found-items/${foundItemId}`)
      .set(guard())
      .expect(200);
    expect(item.body.status).toBe('HANDED_OVER');
    const confirmed = await prisma.matchSuggestion.findUniqueOrThrow({
      where: { id: suggestion!.id },
    });
    expect(confirmed.status).toBe('CONFIRMED');
  });
});
