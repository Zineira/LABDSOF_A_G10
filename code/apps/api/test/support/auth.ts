import { INestApplication } from '@nestjs/common';
import { SessionTokens, type AuthUser } from '../../src/auth/session-token.js';

/** Utilizadores de teste da migração dos utilizadores (US-01). */
export const TEST_USERS = {
  member: {
    id: '00000000-0000-4000-8000-000000000001',
    role: 'MEMBER',
    name: 'Marta Silva',
  },
  otherMember: {
    id: '00000000-0000-4000-8000-000000000002',
    role: 'MEMBER',
    name: 'Tiago Costa',
  },
  guard: {
    id: '00000000-0000-4000-8000-000000000011',
    role: 'GUARD',
    name: 'Rosa Santos',
  },
  admin: {
    id: '00000000-0000-4000-8000-000000000021',
    role: 'ADMIN',
    name: 'Administrador',
  },
} satisfies Record<string, AuthUser>;

/**
 * Cabeçalho `Authorization` de um utilizador de teste, para os testes e2e:
 *
 *   request(app.getHttpServer()).get('/found-items').set(asUser(app, 'guard'))
 */
export function asUser(app: INestApplication, who: keyof typeof TEST_USERS) {
  const { token } = app.get(SessionTokens).sign(TEST_USERS[who]);
  return { Authorization: `Bearer ${token}` };
}

/** Cabeçalho `Authorization` de um utilizador qualquer, por exemplo um só de um teste. */
export function asUserId(
  app: INestApplication,
  id: string,
  role: AuthUser['role'] = 'MEMBER',
) {
  const { token } = app.get(SessionTokens).sign({ id, role, name: 'Teste' });
  return { Authorization: `Bearer ${token}` };
}
