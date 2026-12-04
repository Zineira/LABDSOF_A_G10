import { SessionTokens, type AuthUser } from './session-token.js';

describe('SessionTokens', () => {
  const tokens = new SessionTokens('test-secret', 60);
  const guard: AuthUser = { id: 'u-1', role: 'GUARD', name: 'Rosa Santos' };

  it('reads back the user it signed', () => {
    const { token } = tokens.sign(guard);
    expect(tokens.verify(token)).toEqual(guard);
  });

  it('rejects a token whose payload was changed', () => {
    const { token } = tokens.sign({ ...guard, role: 'MEMBER' });
    const [, signature] = token.split('.');
    const forged = Buffer.from(
      JSON.stringify({
        sub: 'u-1',
        role: 'ADMIN',
        name: 'x',
        exp: 9_999_999_999,
      }),
    ).toString('base64url');
    expect(tokens.verify(`${forged}.${signature}`)).toBeNull();
  });

  it('rejects a token signed with another secret', () => {
    const { token } = new SessionTokens('other-secret', 60).sign(guard);
    expect(tokens.verify(token)).toBeNull();
  });

  it('rejects an expired token', () => {
    const now = Date.now();
    const { token } = tokens.sign(guard, now);
    expect(tokens.verify(token, now + 61_000)).toBeNull();
  });

  it('rejects malformed tokens', () => {
    expect(tokens.verify('')).toBeNull();
    expect(tokens.verify('abc')).toBeNull();
    expect(tokens.verify('a.b.c')).toBeNull();
  });
});
