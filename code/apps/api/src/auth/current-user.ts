import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthUser } from './session-token.js';

/**
 * O identificador de quem faz o pedido, tirado do token da sessão (US-01, ADR-007).
 * O AuthGuard global já respondeu 401 a um pedido sem sessão, por isso aqui há sempre
 * um utilizador, exceto num endpoint `@Public()`. Para o papel e o nome, usar
 * `@CurrentUser()` (decorators.ts).
 */
export const CurrentUserId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string | undefined =>
    context.switchToHttp().getRequest<Request & { user?: AuthUser }>().user?.id,
);
