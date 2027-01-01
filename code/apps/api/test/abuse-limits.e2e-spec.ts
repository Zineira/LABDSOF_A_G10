import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AbuseLimits } from '../src/abuse/abuse-limits.js';
import { AppModule } from '../src/app.module.js';
import { WorkerClient } from '../src/chat/worker.client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUser, asUserId, TEST_USERS } from './support/auth.js';

// Os limites contra abuso (US-23) na api inteira, contra a base de dados. Os outros testes
// correm com os limites desligados (vitest.config.e2e.ts); aqui ligam-se com valores baixos,
// e cada teste usa uma pessoa só dele.
describe('Abuse limits (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const people: string[] = [];
  const items: string[] = [];

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AbuseLimits)
      .useValue({
        ipPerMinute: 0,
        chatPerMinute: 2,
        chatPerDay: 100,
        chatConcurrent: 2,
        openLostReports: 3,
        deskRejections: 3,
        deskLockHours: 24,
      })
      .overrideProvider(WorkerClient)
      .useValue({
        chat: () =>
          Promise.resolve({
            reply: 'O que perdeste?',
            draft: {},
            complete: false,
            usedAi: false,
          }),
      })
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.deskConfirmation.deleteMany({
      where: { foundItemId: { in: items } },
    });
    await prisma.foundItem.deleteMany({ where: { id: { in: items } } });
    await prisma.lostItemReport.deleteMany({
      where: { ownerId: { in: people } },
    });
    await app.close();
  });

  const newPerson = () => {
    const id = randomUUID();
    people.push(id);
    return id;
  };

  const report = (owner: string) =>
    request(app.getHttpServer())
      .post('/lost-items')
      .set(asUserId(app, owner))
      .send({
        description: 'Porta-chaves',
        locations: ['B201'],
        lostFrom: '2026-12-03T13:00:00.000Z',
        lostTo: '2026-12-03T17:00:00.000Z',
      });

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
      })
      .expect(201);
    items.push(res.body.id);
    return res.body.id as string;
  };

  /** As linhas da auditoria, como o administrador as vê. A escrita não faz esperar o pedido. */
  const blocksOf = async (filter: { actorId?: string }, count: number) =>
    vi.waitFor(async () => {
      const res = await request(app.getHttpServer())
        .get('/audit-log')
        .query({ action: 'ABUSE_BLOCKED', ...filter })
        .set(asUser(app, 'admin'))
        .expect(200);
      const rows = res.body as Array<Record<string, unknown>>;
      expect(rows.length).toBeGreaterThanOrEqual(count);
      return rows;
    });

  const decide = (body: object) =>
    request(app.getHttpServer())
      .post('/desk-confirmations')
      .set(asUser(app, 'guard'))
      .send(body);

  it('stops the messages to the assistant above the limit, only for that person', async () => {
    const send = (who: string) =>
      request(app.getHttpServer())
        .post('/chat')
        .set(asUserId(app, who))
        .send({ message: 'Perdi as chaves' });
    const person = newPerson();
    await send(person).expect(200);
    await send(person).expect(200);

    const blocked = await send(person).expect(429);

    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    await send(newPerson()).expect(200);

    // Mais pedidos recusados na mesma hora não enchem a auditoria.
    await send(person).expect(429);
    expect(await blocksOf({ actorId: person }, 1)).toEqual([
      expect.objectContaining({
        actor: { id: person, role: 'MEMBER', name: null },
        targetId: null,
        detail: 'chat_rate',
      }),
    ]);
  });

  it('keeps the maximum of open reports even with requests at the same time', async () => {
    const person = newPerson();

    const results = await Promise.all(
      Array.from({ length: 6 }, () => report(person)),
    );

    expect(results.map((res) => res.status).sort()).toEqual([
      201, 201, 201, 409, 409, 409,
    ]);
    expect(
      await prisma.lostItemReport.count({ where: { ownerId: person } }),
    ).toBe(3);
    // A recusa desfaz a transação do registo, mas a linha da auditoria fica.
    expect(await blocksOf({ actorId: person }, 1)).toEqual([
      expect.objectContaining({ detail: 'open_reports' }),
    ]);
  });

  it('accepts a new report after one is closed', async () => {
    const person = newPerson();
    const first = await report(person).expect(201);
    await report(person).expect(201);
    await report(person).expect(201);
    await report(person).expect(409);

    await prisma.lostItemReport.update({
      where: { id: first.body.id },
      data: { status: 'CANCELLED' },
    });

    await report(person).expect(201);
  });

  it('locks a person at the desk after three rejections, on any of their reports', async () => {
    const person = newPerson();
    const [first, second] = [
      (await report(person).expect(201)).body.id,
      (await report(person).expect(201)).body.id,
    ];
    const foundItemId = await newItem();
    const rejection = {
      foundItemId,
      lostReportId: first,
      result: 'REJECTED',
      rejectionReason: 'Não soube dizer o que tinha dentro',
    };
    for (let i = 0; i < 3; i += 1) await decide(rejection).expect(201);

    const blocked = await decide({
      foundItemId,
      lostReportId: second,
      result: 'APPROVED',
      identityCheck: 'ISEP_CARD',
    }).expect(409);
    expect(blocked.body.message).toMatch(/^Esta pessoa tem 3 ou mais/);
    // Quem pediu foi o vigilante; a pessoa bloqueada é o dono da perda.
    await vi.waitFor(async () => {
      const rows = await blocksOf({ actorId: TEST_USERS.guard.id }, 1);
      expect(rows).toContainEqual(
        expect.objectContaining({
          actor: expect.objectContaining({ role: 'GUARD' }),
          targetId: person,
          detail: 'desk_rejections',
        }),
      );
    });

    // O objeto continua em custódia, e o verdadeiro dono ainda o pode levantar.
    const owner = (await report(newPerson()).expect(201)).body.id;
    await decide({
      foundItemId,
      lostReportId: owner,
      result: 'APPROVED',
      identityCheck: 'ISEP_CARD',
    }).expect(201);
  });
});
