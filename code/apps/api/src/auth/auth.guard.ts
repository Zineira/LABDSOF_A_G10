import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC, ROLES } from './decorators.js';
import { SessionTokens, type AuthUser } from './session-token.js';

/**
 * Guard global da api (ADR-007, NFR-01). Sem `@Public()`, o pedido tem de trazer
 * `Authorization: Bearer <token>`; sem ele ou com um token inválido, responde 401.
 * Com `@Roles(...)`, um papel que não esteja na lista recebe 403.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: SessionTokens,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>();
    const user = this.userFrom(request);
    if (user) request.user = user;

    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets))
      return true;
    if (!user) throw new UnauthorizedException('Sessão em falta ou expirada');

    const roles = this.reflector.getAllAndOverride<AuthUser['role'][]>(
      ROLES,
      targets,
    );
    if (roles && !roles.includes(user.role)) {
      throw new ForbiddenException('Sem permissão para esta ação');
    }
    return true;
  }

  private userFrom(request: Request): AuthUser | null {
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) return null;
    return this.tokens.verify(header.slice('Bearer '.length).trim());
  }
}
