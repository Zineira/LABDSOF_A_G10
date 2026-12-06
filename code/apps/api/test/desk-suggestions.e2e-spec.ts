import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createEvent } from '../src/events/event.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import type { MatchSuggested } from '../src/suggestions/match-suggested.js';
import { SuggestionsService } from '../src/suggestions/suggestions.service.js';
import { asUser } from './support/auth.js';

// O balcão (F3) com as sugestões verdadeiras da F4, sem stubs: o vigilante valida a
// sugestão (US-14), abre o caso pelo código que vai no aviso (US-20) e, na entrega
// (US-24), as sugestões do objeto e da perda fecham-se.
describe('Desk with the validated suggestions of F4 (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const lostIds: string[] = [];
  const foundIds: string[] = [];

  const api = () => request(app.getHttpServer());
  const guard = () => asUser(app, 'guard');

  async function lostReport(description: string) {
    const res = await api()
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({
        description,
        locations: ['B201'],
        lostFrom: '2026-12-01T08:00:00.000Z',
        lostTo: '2026-12-01T12:00:00.000Z',
      })
      .expect(201);
    lostIds.push(res.body.id);
    return res.body.id as string;
  }

  async function foundItem() {
    const res = await api()
      .post('/found-items')
      .set(guard())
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

  /** O que o worker publica (US-12.2) e a F4 guarda. Devolve o ID da sugestão. */
  async function suggest(lostReportId: string, foundItemId: string) {
    await app.get(SuggestionsService).record(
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
    const row = await prisma.matchSuggestion.findUniqueOrThrow({
      where: { lostReportId_foundItemId: { lostReportId, foundItemId } },
    });
    return row.id;
  }

  const statusOf = async (id: string) =>
    (await prisma.matchSuggestion.findUniqueOrThrow({ where: { id } })).status;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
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

  it('opens the case by the code of the notice, and the handover closes the suggestions of the item', async () => {
    const item = await foundItem();
    const owner = await lostReport('Carregador branco de portátil');
    const other = await lostReport('Carregador de telemóvel');
    const ownerSuggestion = await suggest(owner, item);
    const otherSuggestion = await suggest(other, item);

    const validated = await api()
      .post(`/match-suggestions/${ownerSuggestion}/validate`)
      .set(guard())
      .expect(200);
    const caseCode = validated.body.caseCode as string;

    // O vigilante escreve o código como a pessoa o diz.
    const opened = await api()
      .get(`/cases/${caseCode.toLowerCase()}`)
      .set(guard())
      .expect(200);
    expect(opened.body).toMatchObject({
      caseCode,
      suggestionId: ownerSuggestion,
      withoutNotice: false,
      lostReport: { id: owner },
      foundItem: { id: item, status: 'IN_CUSTODY' },
    });

    const approved = await api()
      .post('/desk-confirmations')
      .set(guard())
      .send({ caseCode, result: 'APPROVED', identityCheck: 'ISEP_CARD' })
      .expect(201);
    await api()
      .post(`/desk-confirmations/${approved.body.id}/handover`)
      .set(guard())
      .expect(201);

    expect(await statusOf(ownerSuggestion)).toBe('CONFIRMED');
    expect(await statusOf(otherSuggestion)).toBe('OBSOLETE');

    // Depois da entrega, a página do caso continua a abrir-se, com o objeto entregue.
    const after = await api()
      .get(`/cases/${caseCode}`)
      .set(guard())
      .expect(200);
    expect(after.body.foundItem.status).toBe('HANDED_OVER');
    expect(after.body.approval).toBeNull();
  });

  it('the handover also closes the other suggestions of the same lost report, so the owner is not told twice', async () => {
    const item = await foundItem();
    const otherItem = await foundItem();
    const owner = await lostReport('Carregador branco de portátil');
    const caseSuggestion = await suggest(owner, item);
    const otherSuggestion = await suggest(owner, otherItem);

    const validated = await api()
      .post(`/match-suggestions/${caseSuggestion}/validate`)
      .set(guard())
      .expect(200);
    const approved = await api()
      .post('/desk-confirmations')
      .set(guard())
      .send({
        caseCode: validated.body.caseCode,
        result: 'APPROVED',
        identityCheck: 'ISEP_CARD',
      })
      .expect(201);
    await api()
      .post(`/desk-confirmations/${approved.body.id}/handover`)
      .set(guard())
      .expect(201);

    // O outro objeto continua em custódia, mas a perda já está resolvida.
    expect(await statusOf(caseSuggestion)).toBe('CONFIRMED');
    expect(await statusOf(otherSuggestion)).toBe('OBSOLETE');
    await api()
      .post(`/match-suggestions/${otherSuggestion}/validate`)
      .set(guard())
      .expect(409);
  });

  it('answers 404 for a case code that no suggestion has', async () => {
    await api().get('/cases/CASO-ZZZZZZ').set(guard()).expect(404);
  });
});
