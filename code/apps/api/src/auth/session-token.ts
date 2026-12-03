import { createHmac, timingSafeEqual } from 'node:crypto';

/** O que a api sabe de quem fez o pedido, depois de validar o token. */
export type AuthUser = {
  id: string;
  role: 'MEMBER' | 'GUARD' | 'ADMIN';
  name: string;
};

type Payload = {
  sub: string;
  role: AuthUser['role'];
  name: string;
  exp: number;
};

const ROLES = new Set<string>(['MEMBER', 'GUARD', 'ADMIN']);

/**
 * Token de sessão assinado com HMAC-SHA256: `<payload em base64url>.<assinatura>`.
 * Não é cifrado, por isso só leva o ID, o papel e o nome, nunca dados privados.
 * Com o SSO do ISEP, é só este ficheiro e o AuthService que mudam (ADR-007).
 */
export class SessionTokens {
  constructor(
    private readonly secret: string,
    private readonly ttlSeconds: number,
  ) {}

  sign(user: AuthUser, now = Date.now()): { token: string; expiresAt: Date } {
    const exp = Math.floor(now / 1000) + this.ttlSeconds;
    const payload: Payload = {
      sub: user.id,
      role: user.role,
      name: user.name,
      exp,
    };
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return {
      token: `${body}.${this.signature(body)}`,
      expiresAt: new Date(exp * 1000),
    };
  }

  /** Devolve o utilizador, ou `null` se o token for inválido, adulterado ou estiver expirado. */
  verify(token: string, now = Date.now()): AuthUser | null {
    const [body, signature, extra] = token.split('.');
    if (!body || !signature || extra !== undefined) return null;

    const expected = Buffer.from(this.signature(body));
    const received = Buffer.from(signature);
    if (
      expected.length !== received.length ||
      !timingSafeEqual(expected, received)
    ) {
      return null;
    }

    let payload: Partial<Payload>;
    try {
      payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.name !== 'string' ||
      typeof payload.exp !== 'number' ||
      !ROLES.has(payload.role as string) ||
      payload.exp * 1000 <= now
    ) {
      return null;
    }
    return {
      id: payload.sub,
      role: payload.role as AuthUser['role'],
      name: payload.name,
    };
  }

  private signature(body: string): string {
    return createHmac('sha256', this.secret).update(body).digest('base64url');
  }
}
