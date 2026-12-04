import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createEvent } from '../src/events/event.js';
import { InMemoryEventBus } from '../src/events/event-bus.js';
import { LostItemsService } from '../src/lost-items/lost-items.service.js';
import { LostReportMatches } from '../src/lost-items/lost-report-matches.js';
import type { SuggestionValidated } from '../src/notifications/suggestion-validated.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUser, TEST_USERS } from './support/auth.js';

// Acompanhar as minhas perdas (US-06). O evento entra por um bus em memória, como nos
// testes das notificações; os retries são do bus (events.e2e-spec.ts).

const form = (description: string) => ({
  description,
  locations: ['B201'],
  lostFrom: '2026-12-03T13:00:00.000Z',
  lostTo: '2026-12-03T17:00:00.000Z',
});

describe('My lost items (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.lostItemReport.deleteMany({
      where: { id: { in: createdIds } },
    });
    await app.close();
  });

  async function report(who: 'member' | 'otherMember', description: string) {
    const res = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, who))
      .send(form(description))
      .expect(201);
    createdIds.push(res.body.id);
    return res.body as { id: string };
  }

  async function mine(who: 'member' | 'otherMember' = 'member') {
    const res = await request(app.getHttpServer())
      .get('/me/lost-items')
      .set(asUser(app, who))
      .expect(200);
    return res.body as { id: string; status: string; updatedAt: string }[];
  }

  it('lists only my reports, newest first, while they look for matches', async () => {
    const first = await report('member', 'casaco preto');
    const second = await report('member', 'calculadora científica');
    const other = await report('otherMember', 'guarda-chuva');

    const ids = (await mine()).map((r) => r.id);

    expect(ids.indexOf(second.id)).toBeLessThan(ids.indexOf(first.id));
    expect(ids).not.toContain(other.id);
    expect((await mine()).find((r) => r.id === first.id)).toMatchObject({
      status: 'OPEN',
      caseCode: null,
      dropOffPoint: null,
    });
    expect((await mine('otherMember')).map((r) => r.id)).toEqual(
      expect.arrayContaining([other.id]),
    );
  });

  it('moves to a possible match when a suggestion is validated, with only the case code and the desk', async () => {
    const created = await report('member', 'auscultadores brancos');
    // Uma alteração com um minuto, para ver que a validação a atualiza.
    const before = new Date(Date.now() - 60_000);
    await prisma.lostItemReport.update({
      where: { id: created.id },
      data: { updatedAt: before },
    });
    const bus = new InMemoryEventBus();
    new LostReportMatches(bus, app.get(LostItemsService)).onModuleInit();

    await bus.publish(
      createEvent<SuggestionValidated>({
        type: 'SuggestionValidated',
        suggestionId: randomUUID(),
        lostReportId: created.id,
        foundItemId: randomUUID(),
        caseCode: 'CASO-K7Q4MZ',
        dropOffPoint: {
          name: 'Portaria H',
          openingHours: 'Todos os dias, 24 horas',
        },
      }),
    );

    const listed = (await mine()).find((r) => r.id === created.id);
    expect(listed).toEqual({
      id: created.id,
      status: 'POSSIBLE_MATCH',
      description: 'auscultadores brancos',
      locations: ['B201'],
      approximateLocation: false,
      caseCode: 'CASO-K7Q4MZ',
      dropOffPoint: {
        name: 'Portaria H',
        openingHours: 'Todos os dias, 24 horas',
      },
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(new Date(listed!.updatedAt).getTime()).toBeGreaterThan(
      before.getTime(),
    );
  });

  it('keeps the first case when a second suggestion is validated', async () => {
    const created = await report('member', 'garrafa azul');
    const bus = new InMemoryEventBus();
    new LostReportMatches(bus, app.get(LostItemsService)).onModuleInit();
    const validated = (caseCode: string) =>
      createEvent<SuggestionValidated>({
        type: 'SuggestionValidated',
        suggestionId: randomUUID(),
        lostReportId: created.id,
        foundItemId: randomUUID(),
        caseCode,
        dropOffPoint: { name: 'Bloco B', openingHours: 'Dias úteis' },
      });

    await bus.publish(validated('CASO-AAAAAA'));
    await bus.publish(validated('CASO-BBBBBB'));

    const stored = await prisma.lostItemReport.findUniqueOrThrow({
      where: { id: created.id },
    });
    expect(stored.caseCode).toBe('CASO-AAAAAA');
  });

  it('answers 401 without a session', () => {
    return request(app.getHttpServer()).get('/me/lost-items').expect(401);
  });

  it('never shows the owner', async () => {
    await report('member', 'chaves');
    const body = JSON.stringify(await mine());
    expect(body).not.toContain(TEST_USERS.member.id);
  });
});
