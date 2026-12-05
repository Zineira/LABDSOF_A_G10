import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { createEvent } from '../src/events/event.js';
import { InMemoryEventBus } from '../src/events/event-bus.js';
import { MailService } from '../src/mail/mail.service.js';
import {
  MATCH_FOUND,
  MatchNotificationsService,
} from '../src/notifications/match-notifications.service.js';
import { TestRecipients } from '../src/notifications/recipients.js';
import type { SuggestionValidated } from '../src/notifications/suggestion-validated.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Usa o PostgreSQL (DATABASE_URL) e o Mailpit (SMTP_URL e a API em MAILPIT_URL).
// Os retries e a dead-letter queue são do bus e estão testados em events.e2e-spec.ts.

const smtpUrl = process.env.SMTP_URL ?? 'smtp://localhost:1025';
const mailpitUrl = process.env.MAILPIT_URL ?? 'http://localhost:8025';

/** Os emails no Mailpit para este endereço. */
const inbox = async (to: string) => {
  const response = await fetch(
    `${mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
  );
  return (await response.json()) as {
    messages: { ID: string; Subject: string }[];
  };
};

const text = async (id: string) =>
  (await (await fetch(`${mailpitUrl}/api/v1/message/${id}`)).json()) as {
    Text: string;
  };

const validated = (suggestionId = randomUUID()) =>
  createEvent<SuggestionValidated>({
    type: 'SuggestionValidated',
    suggestionId,
    lostReportId: randomUUID(),
    foundItemId: randomUUID(),
    caseCode: 'K7Q-4MZ',
    dropOffPoint: { name: 'Portaria H', openingHours: 'dias úteis, 8h–20h' },
  });

describe('Match notifications (e2e)', () => {
  const prisma = new PrismaService(
    new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }),
  );
  const mails: MailService[] = [];
  const suggestions: string[] = [];

  /** Um serviço com um destinatário só seu, para os testes não se cruzarem no Mailpit. */
  const setup = (smtp = smtpUrl) => {
    const to = `membro-${randomUUID().slice(0, 8)}@lostfound.local`;
    const config = new ConfigService({
      SMTP_URL: smtp,
      NOTIFICATIONS_TEST_RECIPIENT: to,
    });
    const mail = new MailService(config);
    mails.push(mail);
    const bus = new InMemoryEventBus();
    const service = new MatchNotificationsService(
      bus,
      prisma,
      mail,
      new TestRecipients(config),
      config,
    );
    service.onModuleInit();
    return { to, bus, service };
  };

  afterAll(async () => {
    await prisma.notification.deleteMany({
      where: {
        dedupKey: { in: suggestions.map((s) => `${MATCH_FOUND}:${s}`) },
      },
    });
    await prisma.$disconnect();
    for (const mail of mails) mail.onModuleDestroy();
  });

  it('emails the owner the desk, the opening hours and the case code', async () => {
    const { to, bus } = setup();
    const event = validated();
    suggestions.push(event.suggestionId);

    await bus.publish(event);

    const { messages } = await inbox(to);
    expect(messages).toHaveLength(1);
    const { Text } = await text(messages[0].ID);
    expect(Text).toContain('Portaria H');
    expect(Text).toContain('K7Q-4MZ');
    expect(Text).toContain(TestRecipients.LOST_ITEM);
    expect(Text).toContain(`/lost-items/${event.lostReportId}`);
    const notification = await prisma.notification.findUnique({
      where: { dedupKey: `${MATCH_FOUND}:${event.suggestionId}` },
    });
    expect(notification).toMatchObject({ status: 'SENT', attempts: 1 });
  });

  it('sends one email per suggestion, even when it is validated twice', async () => {
    const { to, bus } = setup();
    const suggestionId = randomUUID();
    suggestions.push(suggestionId);
    const first = validated(suggestionId);

    await bus.publish(first);
    await bus.publish(first);
    await bus.publish(validated(suggestionId));

    expect((await inbox(to)).messages).toHaveLength(1);
  });

  it('sends one email when the same event arrives twice at the same time', async () => {
    const { to, service } = setup();
    const event = validated();
    suggestions.push(event.suggestionId);

    await Promise.all([service.notify(event), service.notify(event)]);

    expect((await inbox(to)).messages).toHaveLength(1);
  });

  it('fails while the email is down, so the event is retried, and sends it on the retry', async () => {
    const down = setup('smtp://localhost:1');
    const event = validated();
    suggestions.push(event.suggestionId);

    await expect(down.service.notify(event)).rejects.toThrow();
    const pending = await prisma.notification.findUnique({
      where: { dedupKey: `${MATCH_FOUND}:${event.suggestionId}` },
    });
    expect(pending).toMatchObject({ status: 'PENDING', attempts: 1 });

    const up = setup();
    await up.service.notify(event);

    expect((await inbox(up.to)).messages).toHaveLength(1);
    const sent = await prisma.notification.findUnique({
      where: { dedupKey: `${MATCH_FOUND}:${event.suggestionId}` },
    });
    expect(sent).toMatchObject({ status: 'SENT', attempts: 2 });
  });
});
