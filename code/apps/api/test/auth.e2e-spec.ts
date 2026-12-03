import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { asUser, TEST_USERS } from './support/auth.js';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  const previous = process.env.MOCK_LOGIN_ENABLED;

  beforeAll(async () => {
    process.env.MOCK_LOGIN_ENABLED = 'true';
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    if (previous === undefined) delete process.env.MOCK_LOGIN_ENABLED;
    else process.env.MOCK_LOGIN_ENABLED = previous;
  });

  it('answers 401 without a session', () => {
    return request(app.getHttpServer())
      .get('/lost-items/00000000-0000-4000-8000-000000000000')
      .expect(401);
  });

  it('answers 401 with a forged token', () => {
    return request(app.getHttpServer())
      .get('/auth/me')
      .set({ Authorization: 'Bearer forged.token' })
      .expect(401);
  });

  it('keeps health public', () => {
    return request(app.getHttpServer()).get('/health').expect(200);
  });

  it('lists the test users of each role for the login page', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/test-users')
      .expect(200);
    const roles = new Set(res.body.map((user: { role: string }) => user.role));
    expect(roles).toEqual(new Set(['MEMBER', 'GUARD', 'ADMIN']));
  });

  it('logs in as a test user and the token identifies the user and the role', async () => {
    const login = await request(app.getHttpServer())
      .post('/auth/mock-login')
      .send({ userId: TEST_USERS.guard.id })
      .expect(200);
    expect(login.body.user).toEqual(TEST_USERS.guard);

    const me = await request(app.getHttpServer())
      .get('/auth/me')
      .set({ Authorization: `Bearer ${login.body.token}` })
      .expect(200);
    expect(me.body).toEqual(TEST_USERS.guard);
  });

  it('answers 404 for an unknown user', () => {
    return request(app.getHttpServer())
      .post('/auth/mock-login')
      .send({ userId: '00000000-0000-4000-8000-000000000999' })
      .expect(404);
  });

  it('accepts the token of the test helper', () => {
    return request(app.getHttpServer())
      .get('/auth/me')
      .set(asUser(app, 'member'))
      .expect(200);
  });
});
