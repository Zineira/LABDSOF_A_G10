import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionTokens } from './session-token.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: SessionTokens,
  ) {}

  /** Utilizadores que se podem escolher no login simulado. */
  testUsers() {
    return this.prisma.user.findMany({
      select: { id: true, name: true, role: true },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
  }

  /** Entra como o utilizador escolhido e devolve o token de sessão. */
  async mockLogin(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, role: true },
    });
    if (!user)
      throw new NotFoundException('Utilizador de teste não encontrado');
    const { token, expiresAt } = this.tokens.sign(user);
    return { token, expiresAt: expiresAt.toISOString(), user };
  }
}
