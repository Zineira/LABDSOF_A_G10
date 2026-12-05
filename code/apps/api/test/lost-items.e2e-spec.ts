import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { OwnerRecipients } from '../src/lost-items/owner-recipients.js';
import { Recipients } from '../src/notifications/recipients.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUser, TEST_USERS } from './support/auth.js';

/** Um pedido válido do formulário (US-31). */
const valid = {
  description: 'Mochila azul com um portátil',
  locations: ['B201', 'B202'],
  approximateLocation: true,
  lostFrom: '2026-12-03T13:00:00.000Z',
  lostTo: '2026-12-03T17:00:00.000Z',
  details: 'tem um autocolante de um gato',
};

describe('Lost items (e2e)', () => {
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

  async function report(body: object = valid) {
    const res = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send(body)
      .expect(201);
    createdIds.push(res.body.id);
    return res;
  }

  it('GET /health reports the database as up', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok', database: 'up' });
  });

  it('POST /lost-items stores the report for the member and GET /lost-items/:id reads it back', async () => {
    const created = await report({
      ...valid,
      description: '  Mochila azul com um portátil  ',
    });

    expect(created.body).toMatchObject({
      id: expect.any(String),
      status: 'OPEN',
      description: 'Mochila azul com um portátil',
      locations: ['B201', 'B202'],
      approximateLocation: true,
      lostBetween: { from: valid.lostFrom, to: valid.lostTo },
      details: valid.details,
    });
    const stored = await prisma.lostItemReport.findUniqueOrThrow({
      where: { id: created.body.id },
    });
    expect(stored.ownerId).toBe(TEST_USERS.member.id);

    const fetched = await request(app.getHttpServer())
      .get(`/lost-items/${created.body.id}`)
      .set(asUser(app, 'member'))
      .expect(200);

    expect(fetched.body).toEqual(created.body);
  });

  it('publishes LostItemReported without the owner', async () => {
    const created = await report();

    const [row] = await prisma.outboxEvent.findMany({
      where: {
        type: 'LostItemReported',
        payload: { path: ['lostReportId'], equals: created.body.id },
      },
    });
    expect(row.payload).toEqual({
      type: 'LostItemReported',
      eventId: row.id,
      occurredAt: expect.any(String),
      lostReportId: created.body.id,
      description: valid.description,
      additionalDescription: valid.details,
      locations: valid.locations,
      approximateLocation: true,
      lostBetween: { from: valid.lostFrom, to: valid.lostTo },
    });
    const text = JSON.stringify(row.payload);
    expect(text).not.toContain(TEST_USERS.member.id);
    expect(text).not.toContain(TEST_USERS.member.name);
  });

  it('sends the match notice to the owner of the report (US-17)', async () => {
    const created = await report();

    expect(app.get(Recipients)).toBeInstanceOf(OwnerRecipients);
    await expect(
      app.get(Recipients).ofLostReport(created.body.id),
    ).resolves.toEqual({
      userId: TEST_USERS.member.id,
      email: 'membro@lostfound.local',
      lostItem: valid.description,
    });
  });

  it('hides the report from another member, but not from the guard', async () => {
    const created = await report();

    await request(app.getHttpServer())
      .get(`/lost-items/${created.body.id}`)
      .set(asUser(app, 'otherMember'))
      .expect(404);
    await request(app.getHttpServer())
      .get(`/lost-items/${created.body.id}`)
      .set(asUser(app, 'guard'))
      .expect(200);
  });

  const invalid: [string, object][] = [
    ['an empty description', { ...valid, description: '   ' }],
    ['no location', { ...valid, locations: [] }],
    ['an empty location', { ...valid, locations: ['  '] }],
    ['no time', { description: valid.description, locations: valid.locations }],
    [
      'an interval that ends before it starts',
      { ...valid, lostFrom: valid.lostTo, lostTo: valid.lostFrom },
    ],
    [
      'an interval in the future',
      { ...valid, lostTo: new Date(Date.now() + 86_400_000).toISOString() },
    ],
    ['an unknown field', { ...valid, email: 'marta@exemplo.pt' }],
  ];

  it.each(invalid)('POST /lost-items rejects %s', async (_case, body) => {
    await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send(body)
      .expect(400);
  });

  it('GET /lost-items/:id returns 404 for an unknown report', () => {
    return request(app.getHttpServer())
      .get('/lost-items/00000000-0000-4000-8000-000000000000')
      .set(asUser(app, 'member'))
      .expect(404);
  });
});
