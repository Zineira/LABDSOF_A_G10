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
