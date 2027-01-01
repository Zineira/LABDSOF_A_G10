import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { matchDedupKey } from './match-notifications.service.js';

/** O que o membro vê: o mesmo assunto e texto do email, sem o estado do envio. */
const visible = {
  id: true,
  subject: true,
  body: true,
  createdAt: true,
  readAt: true,
} as const;

/** Quantas notificações a lista mostra, das mais recentes. */
export const NOTIFICATIONS_PAGE = 50;

/**
 * Centro de notificações na aplicação (US-18).
 *
 * Mostra todas as notificações do membro, enviadas por email ou não: se o email
 * falhar, a notificação já está gravada e aparece aqui na mesma.
 */
@Injectable()
export class NotificationCenterService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.notification.findMany({
      where: { recipientId: userId },
      orderBy: { createdAt: 'desc' },
      take: NOTIFICATIONS_PAGE,
      select: visible,
    });
  }

  async unreadCount(userId: string) {
    const unread = await this.prisma.notification.count({
      where: { recipientId: userId, readAt: null },
    });
    return { unread };
  }

  /** Abre uma notificação: marca-a como lida e devolve-a. */
  async open(userId: string, id: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
      select: { recipientId: true, readAt: true },
    });
    if (!notification) {
      throw new NotFoundException();
    }
    if (notification.recipientId !== userId) {
      throw new ForbiddenException();
    }

    // Só a primeira abertura conta: a data de leitura não muda depois.
    await this.prisma.notification.updateMany({
      where: { id, readAt: null },
      data: { readAt: new Date() },
    });
    return this.prisma.notification.findUniqueOrThrow({
      where: { id },
      select: visible,
    });
  }

  /** Todos os avisos do membro, sem o limite da lista, para os exportar (US-04). */
  exportFor(userId: string) {
    return this.prisma.notification.findMany({
      where: { recipientId: userId },
      orderBy: { createdAt: 'desc' },
      select: visible,
    });
  }

  /** Apaga todos os avisos do membro (US-04). */
  async forgetMember(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    await tx.notification.deleteMany({ where: { recipientId: userId } });
  }

  /**
   * Apaga os avisos destas sugestões, com o caso já anonimizado (US-25): ligavam o caso à
   * pessoa e diziam o que ela perdeu.
   */
  async forgetSuggestions(
    tx: Prisma.TransactionClient,
    suggestionIds: string[],
  ): Promise<void> {
    if (suggestionIds.length === 0) return;
    await tx.notification.deleteMany({
      where: { dedupKey: { in: suggestionIds.map(matchDedupKey) } },
    });
  }
}
