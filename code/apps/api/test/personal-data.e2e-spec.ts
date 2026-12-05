import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:net';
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
import { asUser, TEST_USERS } from './support/auth.js';

// Dados pessoais fora dos logs, dos eventos e da dead-letter queue (T-13, NFR-02).
//
// Os pedidos levam dados pessoais "canário", fáceis de procurar. No fim, nenhum pode
// aparecer no que a api escreveu (stdout e stderr) nem nos eventos gravados no outbox.
// O prompt do modelo está testado no worker (privacy/personal-data.spec.ts, US-15).

const CANARIES = [
  'canario.t13@exemplo.pt',
  '912 345 678',
  'PT50000201231234567890154',
  'Joana Canário',
  'autocolante-canario-7Q',
];
const description = `Mochila azul da Joana Canário, contacto canario.t13@exemplo.pt ou 912 345 678`;
const details = `Tem um autocolante-canario-7Q e o IBAN PT50000201231234567890154 num papel`;

/** Tudo o que a api escreve no stdout e no stderr, enquanto o teste corre. */
function captureOutput() {
  const chunks: string[] = [];
  const spies = [process.stdout, process.stderr].map((stream) =>
    vi.spyOn(stream, 'write').mockImplementation((chunk) => {
      chunks.push(String(chunk));
      return true;
    }),
  );
  return {
    text: () => chunks.join(''),
    restore: () => spies.forEach((spy) => spy.mockRestore()),
  };
}

const leaked = (text: string) => CANARIES.filter((c) => text.includes(c));

/** Canários que só se reconhecem pelo sentido: podem ir no texto da perda nos eventos. */
const FREE_TEXT_CANARIES = ['Joana Canário', 'autocolante-canario-7Q'];

/**
 * Servidor SMTP que rejeita o destinatário e repete o endereço na resposta, como
 * fazem os servidores reais ("550 5.1.1 <pessoa@...>: Recipient address rejected").
 */
function rejectingSmtp(): Promise<{ server: Server; url: string }> {
  const server = createServer((socket) => {
    socket.write('220 smtp.test ESMTP\r\n');
    let buffer = '';
    socket.on('data', (data) => {
      buffer += data.toString();
      let end: number;
      while ((end = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const command = line.slice(0, 4).toUpperCase();
        if (command === 'EHLO' || command === 'HELO')
          socket.write('250 smtp.test\r\n');
        else if (command === 'MAIL') socket.write('250 OK\r\n');
        else if (command === 'RCPT')
          socket.write(
            `550 5.1.1 ${line.slice(line.indexOf('<'))}: Recipient address rejected\r\n`,
          );
        else if (command === 'QUIT') socket.end('221 Bye\r\n');
        else socket.write('503 Bad sequence\r\n');
      }
    });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      resolve({ server, url: `smtp://127.0.0.1:${port}` });
    }),
  );
}

describe('Personal data in logs and events (e2e, T-13)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdIds: string[] = [];
  const start = new Date();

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

  it('keeps the personal data of a report out of the logs and of the events', async () => {
    const output = captureOutput();
    const server = app.getHttpServer();
    try {
      const created = await request(server)
        .post('/lost-items')
        .set(asUser(app, 'member'))
        .send({
          description,
          locations: ['Bar do B'],
          approximateLocation: true,
          lostFrom: '2026-12-03T13:00:00.000Z',
          lostTo: '2026-12-03T17:00:00.000Z',
          details,
        })
        .expect(201);
      createdIds.push(created.body.id);
      await request(server)
        .get(`/lost-items/${created.body.id}`)
        .set(asUser(app, 'member'))
        .expect(200);

      // Pedido inválido: o erro de validação não pode ir para o log com o corpo.
      await request(server)
        .post('/lost-items')
        .set(asUser(app, 'member'))
        .send({ description, email: 'canario.t13@exemplo.pt' })
        .expect(400);

      // O assistente: com ou sem worker, a mensagem não vai para o log.
      await request(server)
        .post('/chat')
        .set(asUser(app, 'member'))
        .send({ message: description, draft: { details } });
    } finally {
      output.restore();
    }

    expect(leaked(output.text())).toEqual([]);

    // A perda publica LostItemReported com a descrição e o que a pessoa acrescentou,
    // porque a correspondência precisa deles (doc 04, `additionalDescription`). O que se
    // reconhece como dado pessoal (email, telefone, IBAN) sai antes; o nome e o
    // autocolante, escritos pela pessoa como parte da descrição, não se distinguem do
    // resto do texto. O dono nunca vai no evento.
    const events = JSON.stringify(
      await prisma.outboxEvent.findMany({
        where: { createdAt: { gte: start } },
      }),
    );
    expect(events).toContain('LostItemReported');
    expect(
      leaked(events).filter((c) => !FREE_TEXT_CANARIES.includes(c)),
    ).toEqual([]);
    expect(events).not.toContain(TEST_USERS.member.id);
    expect(events).not.toContain(TEST_USERS.member.name);
  });

  it('keeps the email of the owner out of the logs and of the dead-letter queue when the email fails', async () => {
    const { server: smtp, url } = await rejectingSmtp();
    const email = 'canario.t13@exemplo.pt';
    const config = new ConfigService({ SMTP_URL: url });
    const mail = new MailService(config);
    const bus = new InMemoryEventBus();
    new MatchNotificationsService(
      bus,
      prisma,
      mail,
      {
        ofLostReport: () =>
          Promise.resolve({
            userId: `member-${randomUUID()}`,
            email,
            lostItem: 'Garrafa de água azul',
          }),
      },
      config,
    ).onModuleInit();
    const event = createEvent<SuggestionValidated>({
      type: 'SuggestionValidated',
      suggestionId: randomUUID(),
      lostReportId: randomUUID(),
      foundItemId: randomUUID(),
      caseCode: 'K7Q-4MZ',
      dropOffPoint: { name: 'Portaria H', openingHours: 'dias úteis, 8h–20h' },
    });

    // O erro do envio é o que vai para o log e para o header x-error da
    // mensagem na dead-letter queue (RabbitMqEventBus).
    const error = await mail.send({ to: email, subject: 'x', text: 'x' }).then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).not.toBeNull();
    expect(String(error)).not.toContain(email);

    const output = captureOutput();
    try {
      await bus.publish(event);
    } finally {
      output.restore();
      mail.onModuleDestroy();
      smtp.close();
      await prisma.notification.deleteMany({
        where: { dedupKey: `MATCH_FOUND:${event.suggestionId}` },
      });
    }
    expect(output.text()).toContain('Falhou o handler de SuggestionValidated');
    expect(output.text()).not.toContain(email);
  });
});
