import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { WorkerClient } from '../src/chat/worker.client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUser } from './support/auth.js';

// O worker é substituído: aqui testa-se a API e a base de dados, não o modelo.
describe('Chat (e2e)', () => {
  let app: INestApplication;
  const worker = { chat: vi.fn() };
  const createdIds: string[] = [];

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(WorkerClient)
      .useValue(worker)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app
      .get(PrismaService)
      .foundItemReport.deleteMany({ where: { id: { in: createdIds } } });
    await app.close();
  });

  it('POST /chat passes the reply through while the conversation goes on', async () => {
    worker.chat.mockResolvedValueOnce({
      reply: 'Em que sala ou local o encontraste?',
      draft: { kind: 'found', description: 'telemóvel', asking: 'location' },
      complete: false,
      usedAi: true,
    });

    const res = await request(app.getHttpServer())
      .post('/chat')
      .set(asUser(app, 'member'))
      .send({ message: 'encontrei um telemóvel' })
      .expect(200);

    expect(res.body).toEqual({
      reply: 'Em que sala ou local o encontraste?',
      draft: { kind: 'found', description: 'telemóvel', asking: 'location' },
      usedAi: true,
    });
  });

  it('POST /chat stores the found item when the conversation ends', async () => {
    worker.chat.mockResolvedValueOnce({
      reply: 'Obrigado! Registei o objeto encontrado.',
      draft: {
        kind: 'found',
        description: 'telemóvel',
        location: 'bar do edifício F',
        timeDescription: 'hoje às 11h',
        details: 'Samsung preto com capa partida',
      },
      complete: true,
      usedAi: false,
    });

    const res = await request(app.getHttpServer())
      .post('/chat')
      .set(asUser(app, 'member'))
      .send({
        message: 'Samsung preto com capa partida',
        draft: {
          kind: 'found',
          description: 'telemóvel',
          location: 'bar do edifício F',
          timeDescription: 'hoje às 11h',
          asking: 'details',
        },
      })
      .expect(200);
    createdIds.push(res.body.saved.id);

    expect(res.body).toMatchObject({ draft: {}, saved: { kind: 'found' } });
    const stored = await app
      .get(PrismaService)
      .foundItemReport.findUnique({ where: { id: res.body.saved.id } });
    expect(stored).toMatchObject({
      description: 'telemóvel',
      location: 'bar do edifício F',
      timeDescription: 'hoje às 11h',
      details: 'Samsung preto com capa partida',
    });
  });

  it('POST /chat rejects an empty message and unknown draft fields', async () => {
    await request(app.getHttpServer())
      .post('/chat')
      .set(asUser(app, 'member'))
      .send({ message: '   ' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/chat')
      .set(asUser(app, 'member'))
      .send({ message: 'olá', draft: { owner: 'x' } })
      .expect(400);
  });
});
