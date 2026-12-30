import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { asUser } from './support/auth.js';

type Role = 'member' | 'guard' | 'admin';
type Endpoint = {
  method: 'get' | 'post' | 'put';
  path: string;
  allowed: Role[];
};

const ROLES: Role[] = ['member', 'guard', 'admin'];
const ANY_ROLE: Role[] = ROLES;
// Um id que não existe, sempre o mesmo para os nomes dos testes não mudarem.
const id = '00000000-0000-4000-8000-0000000000ff';

// Os endpoints com login e os papéis que os podem usar (US-02, NFR-01). Os pedidos têm
// um corpo vazio ou um id que não existe: o guard decide antes da validação, por isso
// quem não tem o papel recebe 403, e quem tem passa e recebe 400 ou 404, sem gravar nada.
const ENDPOINTS: Endpoint[] = [
  // Portaria (F2): os detalhes privados dos objetos só para o vigilante e o administrador
  { method: 'post', path: '/found-items', allowed: ['guard', 'admin'] },
  { method: 'get', path: '/found-items', allowed: ['guard', 'admin'] },
  { method: 'get', path: `/found-items/${id}`, allowed: ['guard', 'admin'] },
  { method: 'get', path: '/categories', allowed: ['guard', 'admin'] },
  // Fotos dos objetos (US-08.2): como os detalhes privados
  {
    method: 'post',
    path: `/found-items/${id}/photos`,
    allowed: ['guard', 'admin'],
  },
  {
    method: 'get',
    path: `/found-items/${id}/photos`,
    allowed: ['guard', 'admin'],
  },
  {
    method: 'get',
    path: `/found-items/${id}/photos/${id}`,
    allowed: ['guard', 'admin'],
  },
  // Correspondência (F4): o dono nunca vê as sugestões, só o aviso depois da validação
  { method: 'get', path: '/match-suggestions', allowed: ['guard', 'admin'] },
  {
    method: 'post',
    path: `/match-suggestions/${id}/validate`,
    allowed: ['guard', 'admin'],
  },
  {
    method: 'post',
    path: `/match-suggestions/${id}/reject`,
    allowed: ['guard', 'admin'],
  },
  // Balcão (F3): só o vigilante confirma a posse e entrega
  { method: 'get', path: '/cases/CASO-NAOEXISTE', allowed: ['guard'] },
  { method: 'get', path: `/cases/without-notice/${id}`, allowed: ['guard'] },
  { method: 'post', path: '/desk-confirmations', allowed: ['guard'] },
  {
    method: 'post',
    path: `/desk-confirmations/${id}/handover`,
    allowed: ['guard'],
  },
  // Auditoria (F2, US-03): só o administrador consulta, e ninguém a altera
  { method: 'get', path: '/audit-log', allowed: ['admin'] },
  // Perdas e avisos (F1, F5): qualquer pessoa com sessão, cada uma só com os seus dados
  { method: 'get', path: '/auth/me', allowed: ANY_ROLE },
  { method: 'post', path: '/lost-items', allowed: ANY_ROLE },
  { method: 'get', path: `/lost-items/${id}`, allowed: ANY_ROLE },
  { method: 'get', path: '/me/lost-items', allowed: ANY_ROLE },
  { method: 'post', path: '/chat', allowed: ANY_ROLE },
  { method: 'get', path: '/me/notifications', allowed: ANY_ROLE },
  { method: 'get', path: '/me/notifications/unread-count', allowed: ANY_ROLE },
  { method: 'post', path: `/me/notifications/${id}/read`, allowed: ANY_ROLE },
  { method: 'get', path: '/me/notification-preferences', allowed: ANY_ROLE },
  { method: 'put', path: '/me/notification-preferences', allowed: ANY_ROLE },
];

describe('Permissions of each role (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  const send = (endpoint: Endpoint) => {
    const req = request(app.getHttpServer())[endpoint.method](endpoint.path);
    return endpoint.method === 'get' ? req : req.send({});
  };

  describe.each(ENDPOINTS)('$method $path', (endpoint) => {
    it('answers 401 without a session', async () => {
      await send(endpoint).expect(401);
    });

    it.each(ROLES)('lets %s in only if the role is allowed', async (role) => {
      const res = await send(endpoint).set(asUser(app, role));
      if (endpoint.allowed.includes(role)) {
        expect([401, 403]).not.toContain(res.status);
      } else {
        expect(res.status).toBe(403);
      }
    });
  });

  describe('records of other people', () => {
    let foundItemId: string;
    let lostReportId: string;

    beforeAll(async () => {
      const item = await request(app.getHttpServer())
        .post('/found-items')
        .set(asUser(app, 'guard'))
        .send({
          category: 'chaves',
          description: 'Molho de chaves',
          location: 'B201',
          foundAt: '2026-12-01T10:30:00.000Z',
          dropOffPointId: 'bloco-b',
          privateDetails: { marks: 'Porta-chaves vermelho' },
        })
        .expect(201);
      foundItemId = item.body.id;

      const report = await request(app.getHttpServer())
        .post('/lost-items')
        .set(asUser(app, 'member'))
        .send({
          description: 'Chaves de casa',
          locations: ['B201'],
          lostFrom: '2026-12-01T08:00:00.000Z',
          lostTo: '2026-12-01T10:00:00.000Z',
        })
        .expect(201);
      lostReportId = report.body.id;
    });

    afterAll(async () => {
      await prisma.foundItem.deleteMany({ where: { id: foundItemId } });
      await prisma.lostItemReport.deleteMany({ where: { id: lostReportId } });
    });

    it('shows the private details of a found item to the guard and the admin, never to a member', async () => {
      for (const role of ['guard', 'admin'] as const) {
        const res = await request(app.getHttpServer())
          .get(`/found-items/${foundItemId}`)
          .set(asUser(app, role))
          .expect(200);
        expect(res.body.privateDetails).toEqual({
          marks: 'Porta-chaves vermelho',
        });
      }
      await request(app.getHttpServer())
        .get(`/found-items/${foundItemId}`)
        .set(asUser(app, 'member'))
        .expect(403);
    });

    // 404 e não 403: a perda de outro membro responde como se não existisse, para não
    // confirmar que existe (lost-items.service.ts).
    it('hides a lost report from another member (404), but not from its owner, the guard or the admin', async () => {
      const get = (who: Role | 'otherMember') =>
        request(app.getHttpServer())
          .get(`/lost-items/${lostReportId}`)
          .set(asUser(app, who));

      await get('member').expect(200);
      await get('guard').expect(200);
      await get('admin').expect(200);
      await get('otherMember').expect(404);
    });

    it('lists only the own lost reports in /me/lost-items', async () => {
      const ids = async (who: 'member' | 'otherMember') => {
        const res = await request(app.getHttpServer())
          .get('/me/lost-items')
          .set(asUser(app, who))
          .expect(200);
        return (res.body as { id: string }[]).map((r) => r.id);
      };

      expect(await ids('member')).toContain(lostReportId);
      expect(await ids('otherMember')).not.toContain(lostReportId);
    });
  });
});
