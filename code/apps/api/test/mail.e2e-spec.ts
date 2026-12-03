import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { connect } from 'amqplib';
import { createEvent, type DomainEvent } from '../src/events/event.js';
import { InMemoryProcessedEvents } from '../src/events/event-bus.js';
import { RabbitMqEventBus } from '../src/events/rabbitmq-event-bus.js';
import { MailService } from '../src/mail/mail.service.js';

// Usa o Mailpit (SMTP_URL e a API em MAILPIT_URL) e o RabbitMQ (RABBITMQ_URL).

const smtpUrl = process.env.SMTP_URL ?? 'smtp://localhost:1025';
const mailpitUrl = process.env.MAILPIT_URL ?? 'http://localhost:8025';
const rabbitUrl = process.env.RABBITMQ_URL;
if (!rabbitUrl)
  throw new Error('Os testes e2e de email precisam de RABBITMQ_URL');

const mailService = (url: string) =>
  new MailService(new ConfigService({ SMTP_URL: url }));

/** Procura no Mailpit um email com este assunto. */
const inbox = async (subject: string) => {
  const response = await fetch(
    `${mailpitUrl}/api/v1/search?query=${encodeURIComponent(`subject:"${subject}"`)}`,
  );
  return (
    (await response.json()) as { messages: { To: { Address: string }[] }[] }
  ).messages;
};

const until = async (check: () => Promise<boolean>, ms = 10000) => {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) throw new Error('Timeout');
    await new Promise((r) => setTimeout(r, 50));
  }
};

describe('Mail (e2e)', () => {
  it('sends an email that shows up in the Mailpit inbox', async () => {
    const mail = mailService(smtpUrl);
    const subject = `Teste ${randomUUID()}`;

    await mail.send({ to: 'membro@example.com', subject, text: 'Olá' });

    const messages = await inbox(subject);
    expect(messages).toHaveLength(1);
    expect(messages[0].To[0].Address).toBe('membro@example.com');
    mail.onModuleDestroy();
  });

  it('fails when the SMTP server is down', async () => {
    const mail = mailService('smtp://localhost:1');

    await expect(
      mail.send({ to: 'membro@example.com', subject: 'x', text: 'x' }),
    ).rejects.toThrow();
    mail.onModuleDestroy();
  });

  it('keeps the notice in the event retries while the simulator is down, then sends it', async () => {
    const down = mailService('smtp://localhost:1');
    const up = mailService(smtpUrl);
    const service = `test-${randomUUID().slice(0, 8)}`;
    const bus = new RabbitMqEventBus({
      url: rabbitUrl,
      service,
      retryDelaysMs: [100, 100, 100],
      processed: new InMemoryProcessedEvents(),
    });
    await bus.start();
    await bus.waitForConnect();

    // A primeira tentativa encontra o simulador em baixo; as seguintes já não.
    let current = down;
    const type = `Notice-${randomUUID()}`;
    const subject = `Aviso ${randomUUID()}`;
    bus.subscribe<DomainEvent>(type, 'mail', async () => {
      const mail = current;
      current = up;
      await mail.send({ to: 'membro@example.com', subject, text: 'Aviso' });
    });
    await new Promise((r) => setTimeout(r, 200));

    try {
      await bus.publish(createEvent<DomainEvent>({ type }));
      await until(async () => (await inbox(subject)).length === 1);
    } finally {
      await bus.onModuleDestroy();
      down.onModuleDestroy();
      up.onModuleDestroy();
      const model = await connect(rabbitUrl);
      const channel = await model.createChannel();
      for (const suffix of ['', '.dlq', '.retry.1', '.retry.2', '.retry.3'])
        await channel.deleteQueue(`${service}.mail${suffix}`);
      await model.close();
    }
  });
});
