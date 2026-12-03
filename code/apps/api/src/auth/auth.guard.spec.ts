import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from './auth.guard.js';
import { IS_PUBLIC, ROLES } from './decorators.js';
import { SessionTokens } from './session-token.js';

describe('AuthGuard', () => {
  const tokens = new SessionTokens('test-secret', 60);
  const member = tokens.sign({
    id: 'm-1',
    role: 'MEMBER',
    name: 'Marta',
  }).token;
  const guardUser = tokens.sign({
    id: 'g-1',
    role: 'GUARD',
    name: 'Rosa',
  }).token;

  function run(meta: Record<string, unknown>, authorization?: string) {
    const request: { headers: Record<string, string>; user?: unknown } = {
      headers: authorization ? { authorization } : {},
    };
    const reflector = {
      getAllAndOverride: (key: string) => meta[key],
    } as unknown as Reflector;
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    const allowed = new AuthGuard(reflector, tokens).canActivate(context);
    return { allowed, request };
  }

  it('denies a request without a session (401)', () => {
    expect(() => run({})).toThrow(UnauthorizedException);
  });

  it('denies an invalid token (401)', () => {
    expect(() => run({}, 'Bearer not-a-token')).toThrow(UnauthorizedException);
  });

  it('lets any authenticated user in when no roles are required', () => {
    const { allowed, request } = run({}, `Bearer ${member}`);
    expect(allowed).toBe(true);
    expect(request.user).toEqual({ id: 'm-1', role: 'MEMBER', name: 'Marta' });
  });

  it('denies a role that is not in @Roles (403)', () => {
    expect(() =>
      run({ [ROLES]: ['GUARD', 'ADMIN'] }, `Bearer ${member}`),
    ).toThrow(ForbiddenException);
  });

  it('lets a listed role in', () => {
    expect(
      run({ [ROLES]: ['GUARD', 'ADMIN'] }, `Bearer ${guardUser}`).allowed,
    ).toBe(true);
  });

  it('lets anyone into a @Public endpoint, and still reads the user when there is one', () => {
    expect(run({ [IS_PUBLIC]: true }).allowed).toBe(true);
    expect(
      run({ [IS_PUBLIC]: true }, `Bearer ${member}`).request.user,
    ).toMatchObject({
      id: 'm-1',
    });
  });
});
