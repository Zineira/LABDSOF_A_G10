import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createEvent } from '../src/events/event.js';
import { InMemoryEventBus } from '../src/events/event-bus.js';
import { MailService } from '../src/mail/mail.service.js';
import { MatchNotificationsService } from '../src/notifications/match-notifications.service.js';
import type { SuggestionValidated } from '../src/notifications/suggestion-validated.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUserId } from './support/auth.js';

// Usa o PostgreSQL (DATABASE_URL). O envio do email está em notifications.e2e-spec.ts.

describe('Notification center (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  // Utilizadores só destes testes, para não verem notificações de outros testes.
  const me = `member-${randomUUID()}`;
  const other = `member-${randomUUID()}`;

  const notify = (recipientId: string, subject: string, createdAt: Date) =>
    prisma.notification.create({
      data: {
        recipientId,
        type: 'MATCH_FOUND',
        dedupKey: `TEST:${randomUUID()}`,
        subject,
        body: `Texto de ${subject}`,
        status: 'SENT',
        createdAt,
      },
    });

  const as = (userId: string) => asUserId(app, userId);

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.notification.deleteMany({
      where: { recipientId: { in: [me, other] } },
    });
    await app.close();
  });

  it('lists only my notifications, newest first, with the same text as the email', async () => {
    await notify(me, 'Primeiro', new Date('2026-12-01T10:00:00Z'));
    await notify(me, 'Segundo', new Date('2026-12-02T10:00:00Z'));
    await notify(other, 'De outra pessoa', new Date('2026-12-02T11:00:00Z'));

    const { body } = await request(app.getHttpServer())
      .get('/me/notifications')
      .set(as(me))
      .expect(200);

    expect(body).toEqual([
      {
        id: expect.any(String),
        subject: 'Segundo',
        body: 'Texto de Segundo',
        createdAt: '2026-12-02T10:00:00.000Z',
        readAt: null,
      },
      expect.objectContaining({ subject: 'Primeiro', readAt: null }),
    ]);
  });

  it('counts the unread ones and opening one marks it as read', async () => {
    const user = `member-${randomUUID()}`;
    const first = await notify(user, 'Um', new Date());
    await notify(user, 'Dois', new Date());
    const server = app.getHttpServer();

    await request(server)
      .get('/me/notifications/unread-count')
      .set(as(user))
      .expect(200)
      .expect({ unread: 2 });

    const opened = await request(server)
      .post(`/me/notifications/${first.id}/read`)
      .set(as(user))
      .expect(200);
    expect(opened.body).toMatchObject({
      subject: 'Um',
      readAt: expect.any(String),
    });

    await request(server)
      .get('/me/notifications/unread-count')
      .set(as(user))
      .expect({ unread: 1 });

    // Abrir outra vez não muda a data de leitura.
    const again = await request(server)
      .post(`/me/notifications/${first.id}/read`)
      .set(as(user))
      .expect(200);
    expect(again.body.readAt).toBe(opened.body.readAt);

    await prisma.notification.deleteMany({ where: { recipientId: user } });
  });

  it("answers 404 when opening someone else's notification, as if it did not exist, and leaves it unread", async () => {
    const theirs = await notify(other, 'Só para o outro', new Date());

    await request(app.getHttpServer())
      .post(`/me/notifications/${theirs.id}/read`)
      .set(as(me))
      .expect(404);

    const stored = await prisma.notification.findUniqueOrThrow({
      where: { id: theirs.id },
    });
    expect(stored.readAt).toBeNull();
  });

  it('answers 404 for a notification that does not exist', () =>
    request(app.getHttpServer())
      .post(`/me/notifications/${randomUUID()}/read`)
      .set(as(me))
      .expect(404));

  it('answers 401 without knowing who is asking', async () => {
    const server = app.getHttpServer();
    await request(server).get('/me/notifications').expect(401);
    await request(server).get('/me/notifications/unread-count').expect(401);
    await request(server)
      .post(`/me/notifications/${randomUUID()}/read`)
      .expect(401);
  });

  it('shows the notice in the app even when the email fails', async () => {
    const user = `member-${randomUUID()}`;
    const config = new ConfigService({ SMTP_URL: 'smtp://localhost:1' });
    const mail = new MailService(config);
    const service = new MatchNotificationsService(
      new InMemoryEventBus(),
      prisma,
      mail,
      {
        ofLostReport: () =>
          Promise.resolve({
            userId: user,
            email: 'membro@lostfound.local',
            lostItem: 'Garrafa de água azul',
          }),
      },
      config,
    );
    const event = createEvent<SuggestionValidated>({
      type: 'SuggestionValidated',
      suggestionId: randomUUID(),
      lostReportId: randomUUID(),
      foundItemId: randomUUID(),
      caseCode: 'K7Q-4MZ',
      dropOffPoint: { name: 'Portaria H', openingHours: 'dias úteis, 8h–20h' },
    });

    await expect(service.notify(event)).rejects.toThrow();
    mail.onModuleDestroy();

    const { body } = await request(app.getHttpServer())
      .get('/me/notifications')
      .set(as(user))
      .expect(200);
    expect(body).toHaveLength(1);
    expect(body[0].body).toContain('K7Q-4MZ');
    expect(body[0].body).toContain('Portaria H');

    await prisma.notification.deleteMany({ where: { recipientId: user } });
  });
});
