import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { SessionTokens } from './session-token.js';

const EIGHT_HOURS = 8 * 60 * 60;

/**
 * Login simulado e autorização por papel (US-01, US-02, ADR-007).
 * O guard é global: todos os endpoints exigem sessão, exceto os `@Public()`.
 */
@Global()
@Module({
  controllers: [AuthController],
  providers: [
    {
      provide: SessionTokens,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const logger = new Logger('AuthModule');
        let secret = config.get<string>('AUTH_SECRET');
        if (!secret) {
          if (config.get('NODE_ENV') === 'production')
            throw new Error('AUTH_SECRET é obrigatória em produção');
          logger.warn(
            'Sem AUTH_SECRET: a usar um segredo só para desenvolvimento',
          );
          secret = 'dev-only-auth-secret';
        }
        if (config.get('MOCK_LOGIN_ENABLED') === 'true') {
          // T-11: com a flag ligada, qualquer pessoa entra com qualquer papel.
          logger.warn(
            'Login simulado ativo (MOCK_LOGIN_ENABLED): não usar em produção',
          );
        }
        return new SessionTokens(
          secret,
          Number(config.get('SESSION_TTL_SECONDS', EIGHT_HOURS)),
        );
      },
    },
    AuthService,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [SessionTokens],
})
export class AuthModule {}
