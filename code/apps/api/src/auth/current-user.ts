import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

export const USER_ID_HEADER = 'x-user-id';

/**
 * O identificador de quem faz o pedido.
 *
 * PROVISÓRIO, até ao login (US-01, ADR-007): vem do header `X-User-Id`, que só o
 * servidor Next.js envia, porque o browser nunca fala diretamente com a api e a porta
 * da api não está exposta. A US-01 troca isto pelo utilizador do token assinado, sem
 * mudar os controladores que usam `@CurrentUserId()`.
 *
 * Sem identificador, responde 401: negado por omissão.
 */
export const CurrentUserId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const request = context.switchToHttp().getRequest<Request>();
    const userId = request.header(USER_ID_HEADER)?.trim();
    if (!userId) {
      throw new UnauthorizedException();
    }
    return userId;
  },
);
