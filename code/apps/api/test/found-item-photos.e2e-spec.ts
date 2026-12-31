import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import {
  MAX_PHOTO_BYTES,
  MAX_PHOTOS_PER_ITEM,
} from '../src/found-items/photos/found-item-photos.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupHttp } from '../src/setup-http.js';
import { asUser, TEST_USERS } from './support/auth.js';
import { jpeg, png } from './support/photos.js';

// Fotos dos objetos (US-08.2), contra a base de dados.
describe('Found item photos (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const items: string[] = [];

  const newItem = async () => {
    const res = await request(app.getHttpServer())
      .post('/found-items')
      .set(asUser(app, 'guard'))
      .send({
        category: 'carregadores',
        description: 'Carregador preto',
        location: 'B201',
        foundAt: '2026-12-29T10:30:00.000Z',
        dropOffPointId: 'bloco-b',
      })
      .expect(201);
    items.push(res.body.id);
    return res.body.id as string;
  };

  const upload = (
    id: string,
    photo: Buffer,
    who: 'guard' | 'admin' | 'member' = 'guard',
    filename = 'foto.jpg',
  ) =>
    request(app.getHttpServer())
      .post(`/found-items/${id}/photos`)
      .set(asUser(app, who))
      .attach('photo', photo, filename);

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    // Como no main.ts.
    app = moduleFixture.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    setupHttp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    // As fotos saem com o objeto (ON DELETE CASCADE).
    await prisma.foundItem.deleteMany({ where: { id: { in: items } } });
    await app.close();
  });

  it('adds one or more photos to an item and lists them, oldest first', async () => {
    const id = await newItem();

    const first = await upload(id, jpeg()).expect(201);
    await upload(id, png(), 'admin', 'etiqueta.png').expect(201);

    expect(first.body).toEqual({
      id: expect.any(String),
      contentType: 'image/jpeg',
      size: jpeg().length,
      createdAt: expect.any(String),
    });
    const list = await request(app.getHttpServer())
      .get(`/found-items/${id}/photos`)
      .set(asUser(app, 'guard'))
      .expect(200);
    expect(
      list.body.map((photo: { contentType: string }) => photo.contentType),
    ).toEqual(['image/jpeg', 'image/png']);
    const [row] = await prisma.foundItemPhoto.findMany({
      where: { id: first.body.id },
    });
    expect(row.addedById).toBe(TEST_USERS.guard.id);
  });

  it('gives the image back with its type, never cached, and records it in the audit', async () => {
    const id = await newItem();
    const photo = (await upload(id, png()).expect(201)).body;

    const res = await request(app.getHttpServer())
      .get(`/found-items/${id}/photos/${photo.id}`)
      .set(asUser(app, 'guard'))
      .buffer(true)
      .parse((response, done) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);

    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect((res.body as Buffer).equals(png())).toBe(true);
    const audit = await prisma.auditEntry.findMany({
      where: { foundItemId: id, targetId: photo.id },
    });
    expect(audit).toMatchObject([
      { action: 'PRIVATE_DETAILS_VIEWED', actorId: TEST_USERS.guard.id },
    ]);
  });

  it('removes the EXIF of the photo before saving it, such as the GPS position', async () => {
    const id = await newItem();

    const res = await upload(id, jpeg({ exif: 'GPS 41.1780 -8.6080' })).expect(
      201,
    );

    const [row] = await prisma.foundItemPhoto.findMany({
      where: { id: res.body.id },
    });
    expect(Buffer.from(row.data).toString('latin1')).not.toContain('GPS');
    expect(Buffer.from(row.data).equals(jpeg())).toBe(true);
  });

  it('never shows the photos to a member', async () => {
    const id = await newItem();
    const photo = (await upload(id, jpeg()).expect(201)).body;

    await upload(id, jpeg(), 'member').expect(403);
    await request(app.getHttpServer())
      .get(`/found-items/${id}/photos`)
      .set(asUser(app, 'member'))
      .expect(403);
    await request(app.getHttpServer())
      .get(`/found-items/${id}/photos/${photo.id}`)
      .set(asUser(app, 'member'))
      .expect(403);
    await request(app.getHttpServer())
      .get(`/found-items/${id}/photos/${photo.id}`)
      .expect(401);
  });

  it('does not publish an event: the photos never reach the worker or the model', async () => {
    const id = await newItem();
    const before = new Date();

    await upload(id, jpeg()).expect(201);

    const events = await prisma.outboxEvent.findMany({
      where: { createdAt: { gte: before } },
    });
    expect(
      events.filter((event) => JSON.stringify(event.payload).includes(id)),
    ).toEqual([]);
  });

  it('accepts only JPEG and PNG, by their content and not by the name', async () => {
    const id = await newItem();

    const svg = await upload(
      id,
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      'guard',
      'foto.jpg',
    ).expect(400);
    expect(svg.body.message).toBe('A foto tem de ser JPEG ou PNG.');
    await upload(id, jpeg().subarray(0, 30)).expect(400);
    await request(app.getHttpServer())
      .post(`/found-items/${id}/photos`)
      .set(asUser(app, 'guard'))
      .expect(400);
  });

  it(`refuses a photo over ${MAX_PHOTO_BYTES / 1024 / 1024} MB`, async () => {
    const id = await newItem();
    const big = Buffer.concat([jpeg(), Buffer.alloc(MAX_PHOTO_BYTES)]);

    await upload(id, big).expect(413);
  });

  it(`keeps at most ${MAX_PHOTOS_PER_ITEM} photos per item`, async () => {
    const id = await newItem();
    for (let n = 0; n < MAX_PHOTOS_PER_ITEM; n++) {
      await upload(id, jpeg()).expect(201);
    }

    await upload(id, jpeg()).expect(409);
  });

  it(`does not go past ${MAX_PHOTOS_PER_ITEM} photos when two are sent at the same time`, async () => {
    const id = await newItem();
    for (let n = 0; n < MAX_PHOTOS_PER_ITEM - 1; n++) {
      await upload(id, jpeg()).expect(201);
    }

    const results = await Promise.all([
      upload(id, jpeg()),
      upload(id, jpeg()),
      upload(id, jpeg()),
    ]);

    expect(results.map((res) => res.status).sort()).toEqual([201, 409, 409]);
    expect(
      await prisma.foundItemPhoto.count({ where: { foundItemId: id } }),
    ).toBe(MAX_PHOTOS_PER_ITEM);
  });

  it('refuses photos for an item that is no longer at the desk', async () => {
    const id = await newItem();
    await prisma.foundItem.update({
      where: { id },
      data: { status: 'HANDED_OVER' },
    });

    await upload(id, jpeg()).expect(409);
  });

  it('answers 404 for an item or a photo that does not exist, or of another item', async () => {
    const id = await newItem();
    const other = await newItem();
    const photo = (await upload(other, jpeg()).expect(201)).body;
    const missing = '00000000-0000-4000-8000-0000000000ff';

    await upload(missing, jpeg()).expect(404);
    await request(app.getHttpServer())
      .get(`/found-items/${missing}/photos`)
      .set(asUser(app, 'guard'))
      .expect(404);
    await request(app.getHttpServer())
      .get(`/found-items/${id}/photos/${photo.id}`)
      .set(asUser(app, 'guard'))
      .expect(404);
  });
});
