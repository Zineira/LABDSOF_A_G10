import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUser } from './support/auth.js';

describe('Lost items (e2e)', () => {
  let app: INestApplication;
  const createdIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app
      .get(PrismaService)
      .lostItemReport.deleteMany({ where: { id: { in: createdIds } } });
    await app.close();
  });

  it('GET /health reports the database as up', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok', database: 'up' });
  });

  it('POST /lost-items stores the report and GET /lost-items/:id reads it back', async () => {
    const created = await request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({ description: '  Mochila azul com um portátil  ' })
      .expect(201);
    createdIds.push(created.body.id);

    expect(created.body).toMatchObject({
      id: expect.any(String),
      description: 'Mochila azul com um portátil',
    });

    const fetched = await request(app.getHttpServer())
      .get(`/lost-items/${created.body.id}`)
      .set(asUser(app, 'member'))
      .expect(200);

    expect(fetched.body).toEqual(created.body);
  });

  it('POST /lost-items rejects an empty description', () => {
    return request(app.getHttpServer())
      .post('/lost-items')
      .set(asUser(app, 'member'))
      .send({ description: '   ' })
      .expect(400);
  });

  it('GET /lost-items/:id returns 404 for an unknown report', () => {
    return request(app.getHttpServer())
      .get('/lost-items/00000000-0000-4000-8000-000000000000')
      .set(asUser(app, 'member'))
      .expect(404);
  });
});
