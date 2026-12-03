import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

describe('AuthController', () => {
  const auth = {
    testUsers: vi.fn(),
    mockLogin: vi.fn(),
  } as unknown as AuthService;
  const controller = (flag?: string) =>
    new AuthController(auth, { get: () => flag } as unknown as ConfigService);

  it('hides the mock login when MOCK_LOGIN_ENABLED is not "true" (T-11)', () => {
    expect(() => controller(undefined).testUsers()).toThrow(NotFoundException);
    expect(() => controller('false').mockLogin({ userId: 'x' })).toThrow(
      NotFoundException,
    );
  });

  it('offers the mock login when the flag is on', () => {
    controller('true').mockLogin({ userId: 'x' });
    expect(auth.mockLogin).toHaveBeenCalledWith('x');
  });
});
