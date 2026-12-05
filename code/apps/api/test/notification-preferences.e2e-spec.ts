import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createEvent } from '../src/events/event.js';
import { InMemoryEventBus } from '../src/events/event-bus.js';
import { MailService } from '../src/mail/mail.service.js';
import {
  MATCH_FOUND,
  MatchNotificationsService,
} from '../src/notifications/match-notifications.service.js';
import type { SuggestionValidated } from '../src/notifications/suggestion-validated.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUserId } from './support/auth.js';

// Usa o PostgreSQL (DATABASE_URL) e o Mailpit (SMTP_URL e a API em MAILPIT_URL).

const smtpUrl = process.env.SMTP_URL ?? 'smtp://localhost:1025';
const mailpitUrl = process.env.MAILPIT_URL ?? 'http://localhost:8025';

/** Quantos emails há no Mailpit para este endereço. */
const emailsTo = async (to: string) => {
  const response = await fetch(
    `${mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
  );
  return ((await response.json()) as { messages: unknown[] }).messages.length;
};

const validated = () =>
  createEvent<SuggestionValidated>({
    type: 'SuggestionValidated',
    suggestionId: randomUUID(),
    lostReportId: randomUUID(),
    foundItemId: randomUUID(),
    caseCode: 'K7Q-4MZ',
    dropOffPoint: { name: 'Portaria H', openingHours: 'dias úteis, 8h–20h' },
  });

describe('Notification preferences (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const users: string[] = [];
  const mails: MailService[] = [];

  /** Um membro só deste teste, com um endereço só seu no Mailpit. */
  const member = async () => {
    const id = randomUUID();
    const email = `membro-${id.slice(0, 8)}@lostfound.local`;
    await prisma.user.create({
      data: { id, email, name: 'Teste', role: 'MEMBER' },
    });
    users.push(id);
    return { id, email };
  };

  /** O consumidor do `SuggestionValidated`, a avisar sempre este membro. */
  const notifier = (to: { id: string; email: string }, smtp = smtpUrl) => {
    const config = new ConfigService({ SMTP_URL: smtp });
    const mail = new MailService(config);
    mails.push(mail);
    return new MatchNotificationsService(
      new InMemoryEventBus(),
      prisma,
      mail,
      {
        ofLostReport: () =>
          Promise.resolve({
            userId: to.id,
            email: to.email,
            lostItem: 'Garrafa de água azul',
          }),
      },
      config,
    );
  };

  const setEmail = (userId: string, email: boolean) =>
    request(app.getHttpServer())
      .put('/me/notification-preferences')
      .set(asUserId(app, userId))
      .send({ email })
      .expect(200);

  /** O que o membro vê no centro de notificações. */
  const inApp = async (userId: string) =>
    (
      await request(app.getHttpServer())
        .get('/me/notifications')
        .set(asUserId(app, userId))
        .expect(200)
    ).body as { subject: string }[];

  const stored = (event: SuggestionValidated) =>
    prisma.notification.findUniqueOrThrow({
      where: { dedupKey: `${MATCH_FOUND}:${event.suggestionId}` },
    });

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
      where: { recipientId: { in: users } },
    });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    for (const mail of mails) mail.onModuleDestroy();
    await app.close();
  });

  describe('the preference', () => {
    it('is email and app by default', async () => {
      const { id } = await member();

      await request(app.getHttpServer())
        .get('/me/notification-preferences')
        .set(asUserId(app, id))
        .expect(200)
        .expect({ email: true });
    });

    it('is saved with the user and only changes mine', async () => {
      const me = await member();
      const other = await member();

      await setEmail(me.id, false).expect({ email: false });

      await request(app.getHttpServer())
        .get('/me/notification-preferences')
        .set(asUserId(app, me.id))
        .expect({ email: false });
      await request(app.getHttpServer())
        .get('/me/notification-preferences')
        .set(asUserId(app, other.id))
        .expect({ email: true });

      await setEmail(me.id, true).expect({ email: true });
    });

    it('answers 400 when the choice is not true or false', async () => {
      const { id } = await member();
      const server = app.getHttpServer();

      await request(server)
        .put('/me/notification-preferences')
        .set(asUserId(app, id))
        .send({ email: 'no' })
        .expect(400);
      await request(server)
        .put('/me/notification-preferences')
        .set(asUserId(app, id))
        .send({})
        .expect(400);
    });

    it('answers 404 for a session without a user', () =>
      request(app.getHttpServer())
        .get('/me/notification-preferences')
        .set(asUserId(app, randomUUID()))
        .expect(404));

    it('answers 401 without knowing who is asking', async () => {
      const server = app.getHttpServer();
      await request(server).get('/me/notification-preferences').expect(401);
      await request(server)
        .put('/me/notification-preferences')
        .send({ email: false })
        .expect(401);
    });
  });

  describe('the match notice', () => {
    it('goes by email and to the app when the email is on', async () => {
      const me = await member();
      const event = validated();

      await notifier(me).notify(event);

      expect(await emailsTo(me.email)).toBe(1);
      expect(await inApp(me.id)).toHaveLength(1);
      expect(await stored(event)).toMatchObject({ status: 'SENT' });
    });

    it('goes only to the app when the email is off', async () => {
      const me = await member();
      await setEmail(me.id, false);
      const event = validated();

      await notifier(me).notify(event);

      expect(await emailsTo(me.email)).toBe(0);
      const notices = await inApp(me.id);
      expect(notices).toHaveLength(1);
      expect(notices[0].subject).toContain('correspondência');
      expect(await stored(event)).toMatchObject({ status: 'APP_ONLY' });
    });

    it('is not emailed on the retry when the email was turned off after a failure', async () => {
      const me = await member();
      const event = validated();

      await expect(
        notifier(me, 'smtp://localhost:1').notify(event),
      ).rejects.toThrow();
      await setEmail(me.id, false);
      await notifier(me).notify(event);

      expect(await emailsTo(me.email)).toBe(0);
      expect(await inApp(me.id)).toHaveLength(1);
      expect(await stored(event)).toMatchObject({
        status: 'APP_ONLY',
        attempts: 2,
      });
    });

    it('is not emailed later when the email is turned back on', async () => {
      const me = await member();
      await setEmail(me.id, false);
      const event = validated();
      await notifier(me).notify(event);

      await setEmail(me.id, true);
      await notifier(me).notify(event);

      expect(await emailsTo(me.email)).toBe(0);
      expect(await inApp(me.id)).toHaveLength(1);
    });
  });
});
