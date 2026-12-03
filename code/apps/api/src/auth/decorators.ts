import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthUser } from './session-token.js';

export const IS_PUBLIC = 'auth:isPublic';
export const ROLES = 'auth:roles';

/**
 * Endpoint aberto, sem sessão. Tudo o resto exige sessão (negado por omissão, ADR-007).
 * Usar só onde o backlog o pede: health, métricas, login e locais de entrega (US-32).
 */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/**
 * Só estes papéis podem chamar o endpoint; os outros recebem 403 (US-02).
 * Pode ir no controller inteiro ou num método; o do método ganha.
 *
 *   @Roles('GUARD', 'ADMIN')
 *   @Post()
 *   create(@CurrentUser() user: AuthUser, @Body() dto: CreateFoundItemDto) { ... }
 */
export const Roles = (...roles: AuthUser['role'][]) =>
  SetMetadata(ROLES, roles);

/** O utilizador autenticado do pedido. Num endpoint `@Public()`, pode vir `undefined`. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser | undefined =>
    ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>().user,
);
