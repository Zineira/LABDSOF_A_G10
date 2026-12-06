import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { CUSTODY_CODE_PATTERN } from '../src/found-items/custody-code.js';
import { FoundItemsService } from '../src/found-items/found-items.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUser, TEST_USERS } from './support/auth.js';

describe('Found items (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdIds: string[] = [];

  const valid = {
    category: 'carregadores',
    description: 'Carregador branco de portátil',
    location: 'B201',
    foundAt: '2026-12-01T10:30:00.000Z',
    dropOffPointId: 'bloco-b',
    privateDetails: {
      marks: 'Risco no cabo e autocolante azul',
      serialNumber: 'SN-12345',
    },
  };

  async function register(body: object = valid, status = 201) {
    const res = await request(app.getHttpServer())
      .post('/found-items')
      .set(asUser(app, 'guard'))
      .send(body)
      .expect(status);
    if (res.body?.id) createdIds.push(res.body.id);
    return res;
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
    await prisma.foundItem.deleteMany({ where: { id: { in: createdIds } } });
    await app.close();
  });

  it('registers the item in custody with a custody code', async () => {
    const res = await register();

    expect(res.body).toMatchObject({
      custodyCode: expect.stringMatching(CUSTODY_CODE_PATTERN),
      status: 'IN_CUSTODY',
      category: 'carregadores',
      description: valid.description,
      location: 'B201',
      foundAt: valid.foundAt,
      dropOffPoint: { id: 'bloco-b', name: 'Bloco B' },
      privateDetails: valid.privateDetails,
    });
    const stored = await prisma.foundItem.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(stored.registeredById).toBe(TEST_USERS.guard.id);
  });

  it('publishes FoundItemRegistered with public fields only', async () => {
    const res = await register();

    const [row] = await prisma.outboxEvent.findMany({
      where: {
        type: 'FoundItemRegistered',
        payload: { path: ['foundItemId'], equals: res.body.id },
      },
    });
    expect(row.payload).toEqual({
      type: 'FoundItemRegistered',
      eventId: row.id,
      occurredAt: expect.any(String),
      foundItemId: res.body.id,
      category: 'carregadores',
      description: valid.description,
      foundLocation: 'B201',
      foundAt: valid.foundAt,
    });
    // Nem detalhes privados, nem o código de custódia, nem quem registou (US-15, NFR-02).
    const text = JSON.stringify(row.payload);
    expect(text).not.toContain(valid.privateDetails.marks);
    expect(text).not.toContain(valid.privateDetails.serialNumber);
    expect(text).not.toContain(res.body.custodyCode);
    expect(text).not.toContain(TEST_USERS.guard.id);
  });

  it('keeps who handed it in, when the person wants to', async () => {
    const res = await register({
      ...valid,
      handedInByEmail: 'membro2@lostfound.local',
    });
    const stored = await prisma.foundItem.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(stored.handedInById).toBe(TEST_USERS.otherMember.id);
  });

  it.each([
    ['an unknown category', { category: 'nao-existe' }],
    ['an unknown drop-off point', { dropOffPointId: 'nao-existe' }],
    ['an unknown field', { foundLocation: 'B201' }],
    ['a date in the future', { foundAt: '2999-01-01T00:00:00.000Z' }],
    ['an empty description', { description: '   ' }],
    [
      'an unknown person who handed it in',
      { handedInByEmail: 'ninguem@lostfound.local' },
    ],
  ])('rejects %s (400)', async (_case, change) => {
    await register({ ...valid, ...change }, 400);
  });

  it('only lets guards and admins register and read items (FB-01)', async () => {
    await request(app.getHttpServer())
      .post('/found-items')
      .send(valid)
      .expect(401);
    await request(app.getHttpServer())
      .post('/found-items')
      .set(asUser(app, 'member'))
      .send(valid)
      .expect(403);

    const { body } = await register();
    await request(app.getHttpServer())
      .get(`/found-items/${body.id}`)
      .set(asUser(app, 'member'))
      .expect(403);
    const read = await request(app.getHttpServer())
      .get(`/found-items/${body.id}`)
      .set(asUser(app, 'admin'))
      .expect(200);
    expect(read.body.privateDetails).toEqual(valid.privateDetails);
  });

  it('shows the drop-off points without login and the categories only to guards', async () => {
    const points = await request(app.getHttpServer())
      .get('/drop-off-points')
      .expect(200);
    expect(points.body.map((p: { id: string }) => p.id)).toEqual([
      'bloco-b',
      'portaria-h',
    ]);

    await request(app.getHttpServer())
      .get('/categories')
      .set(asUser(app, 'member'))
      .expect(403);
    const categories = await request(app.getHttpServer())
      .get('/categories')
      .set(asUser(app, 'guard'))
      .expect(200);
    expect(categories.body).toContainEqual({ id: 'chaves', name: 'Chaves' });
  });

  describe('inventory (US-26)', () => {
    // Um sítio só deste teste, para não apanhar objetos de outros testes.
    const place = `Sala ${Date.now()}`;
    // Outro sítio, para o objeto de julho não entrar nos outros testes.
    const summer = `Bar ${Date.now()}`;
    const items: Record<string, { id: string; custodyCode: string }> = {};

    const list = (
      query: Record<string, string>,
      role: keyof typeof TEST_USERS = 'guard',
    ) =>
      request(app.getHttpServer())
        .get('/found-items')
        .query(query)
        .set(asUser(app, role));
    const ids = (res: { body: { id: string }[] }) =>
      res.body.map((item) => item.id).sort();

    beforeAll(async () => {
      const add = async (name: string, change: object) => {
        const res = await register({ ...valid, location: place, ...change });
        items[name] = res.body;
      };
      await add('keys', {
        category: 'chaves',
        foundAt: '2026-11-10T09:00:00.000Z',
      });
      await add('charger', {
        category: 'carregadores',
        foundAt: '2026-11-20T15:00:00.000Z',
        dropOffPointId: 'portaria-h',
      });
      // 23:30 UTC a 14/07 já é 15/07 em Lisboa (verão, UTC+1).
      await add('umbrella', {
        category: 'guarda-chuvas',
        location: summer,
        foundAt: '2026-07-14T23:30:00.000Z',
      });
      await add('bottle', {
        category: 'garrafas',
        location: `${place} (bar)`,
        foundAt: '2026-11-30T23:30:00.000Z',
      });
      const service = app.get(FoundItemsService);
      await prisma.$transaction((tx) =>
        service.changeStatus(tx, items.bottle.id, {
          from: ['IN_CUSTODY'],
          to: 'HANDED_OVER',
        }),
      );
    });

    it('lists the most recently found first', async () => {
      const res = await list({ location: place }).expect(200);
      expect(res.body.map((item: { id: string }) => item.id)).toEqual([
        items.bottle.id,
        items.charger.id,
        items.keys.id,
      ]);
      expect(res.body[0]).toMatchObject({
        custodyCode: items.bottle.custodyCode,
        category: 'garrafas',
        status: 'HANDED_OVER',
        dropOffPoint: { id: 'bloco-b' },
      });
    });

    it.each([
      ['status', { status: 'IN_CUSTODY' }, ['charger', 'keys']],
      ['category', { category: 'chaves' }, ['keys']],
      ['drop-off point', { dropOffPointId: 'portaria-h' }, ['charger']],
      ['location', { location: `${place} (BAR)` }, ['bottle']],
      ['date from', { from: '2026-11-20' }, ['bottle', 'charger']],
      [
        'date to, including the whole day',
        { to: '2026-11-20' },
        ['charger', 'keys'],
      ],
      // 23:30 UTC a 30/11 ainda é 30/11 em Lisboa (inverno, UTC+0).
      ['a single day', { from: '2026-11-30', to: '2026-11-30' }, ['bottle']],
      [
        'several filters at once',
        { status: 'IN_CUSTODY', from: '2026-11-15' },
        ['charger'],
      ],
    ])('filters by %s', async (_case, query, expected) => {
      const res = await list({ location: place, ...query }).expect(200);
      expect(ids(res)).toEqual(expected.map((name) => items[name].id).sort());
    });

    it('uses the Lisbon day in summer too (UTC+1)', async () => {
      const day = await list({
        location: summer,
        from: '2026-07-15',
        to: '2026-07-15',
      }).expect(200);
      expect(ids(day)).toEqual([items.umbrella.id]);
      const dayBefore = await list({
        location: summer,
        to: '2026-07-14',
      }).expect(200);
      expect(ids(dayBefore)).toEqual([]);
    });

    it('searches by the custody code, whole or just the start, in any case', async () => {
      const code = items.keys.custodyCode;
      const whole = await list({ code }).expect(200);
      expect(ids(whole)).toEqual([items.keys.id]);
      const start = await list({
        code: code.slice(0, 7).toLowerCase(),
        location: place,
      }).expect(200);
      expect(ids(start)).toContain(items.keys.id);
    });

    it.each([
      ['an unknown status', { status: 'LOST' }],
      ['an invalid date', { from: 'ontem' }],
      ['an unknown filter', { owner: 'x' }],
    ])('rejects %s (400)', async (_case, query) => {
      await list(query).expect(400);
    });

    it('is only for guards and admins (FB-01)', async () => {
      await request(app.getHttpServer()).get('/found-items').expect(401);
      await list({}, 'member').expect(403);
      await list({ location: place }, 'admin').expect(200);
    });
  });

  it('changes the state with optimistic locking for the desk (F3)', async () => {
    const { body } = await register();
    const service = app.get(FoundItemsService);
    const change = {
      from: ['IN_CUSTODY' as const],
      to: 'IN_CONFIRMATION' as const,
    };

    const { version } = await prisma.$transaction((tx) =>
      service.changeStatus(tx, body.id, { ...change, version: body.version }),
    );
    expect(version).toBe(body.version + 1);

    // Mesma versão outra vez: outro pedido já mudou o objeto.
    await expect(
      prisma.$transaction((tx) =>
        service.changeStatus(tx, body.id, {
          from: ['IN_CONFIRMATION'],
          to: 'IN_CUSTODY',
          version: body.version,
        }),
      ),
    ).rejects.toMatchObject({ status: 409 });
    // Estado errado.
    await expect(
      prisma.$transaction((tx) => service.changeStatus(tx, body.id, change)),
    ).rejects.toMatchObject({ status: 409 });
  });
});
