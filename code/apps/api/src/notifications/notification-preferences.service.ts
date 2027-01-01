import { Injectable, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { NotificationPreferencesDto } from './dto/notification-preferences.dto.js';

/**
 * Preferência de notificação do membro, guardada com o utilizador (US-19).
 *
 * Só decide o email: o aviso na aplicação sai sempre, para ninguém perder um objeto
 * por causa das preferências.
 */
@Injectable()
export class NotificationPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<NotificationPreferencesDto> {
    // O id da sessão pode não ser um UUID (o login simulado aceita outros nos testes).
    const user = isUUID(userId)
      ? await this.prisma.user.findUnique({
          where: { id: userId },
          select: { emailNotifications: true },
        })
      : null;
    if (!user) {
      throw new NotFoundException();
    }
    return { email: user.emailNotifications };
  }

  async set(
    userId: string,
    preferences: NotificationPreferencesDto,
  ): Promise<NotificationPreferencesDto> {
    const { count } = isUUID(userId)
      ? await this.prisma.user.updateMany({
          where: { id: userId },
          data: { emailNotifications: preferences.email },
        })
      : { count: 0 };
    if (count === 0) {
      throw new NotFoundException();
    }
    return { email: preferences.email };
  }

  /** Apaga a escolha do membro (US-04): volta ao valor de quem nunca escolheu. */
  async reset(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.user.updateMany({
      where: { id: userId },
      data: { emailNotifications: true },
    });
  }
}
