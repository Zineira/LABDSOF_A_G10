import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { AuthUser } from '../auth/session-token.js';
import { DeskConfirmationsService } from '../cases/desk-confirmations.service.js';
import { FoundItemsService } from '../found-items/found-items.service.js';
import { LostItemsService } from '../lost-items/lost-items.service.js';
import { NotificationCenterService } from '../notifications/notification-center.service.js';
import { NotificationPreferencesService } from '../notifications/notification-preferences.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SuggestionsForDesk } from '../suggestions/desk-adapters.js';

/** Quantas perdas se apagaram e quantas ficaram, à espera da entrega. */
export type ErasedData = { erasedReports: number; keptReports: number };

/**
 * O que o sistema guarda sobre a pessoa (US-04): ver, exportar e apagar. Cada fatia lê e
 * escreve nas suas tabelas, pelo seu serviço.
 */
@Injectable()
export class MyDataService {
  private readonly logger = new Logger(MyDataService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly lostItems: LostItemsService,
    private readonly foundItems: FoundItemsService,
    private readonly confirmations: DeskConfirmationsService,
    private readonly suggestions: SuggestionsForDesk,
    private readonly notifications: NotificationCenterService,
    private readonly preferences: NotificationPreferencesService,
  ) {}

  async export(user: AuthUser) {
    const account = await this.account(user);
    const [reports, notifications, preferences, handedInItems] =
      await Promise.all([
        this.lostItems.exportMine(user),
        this.notifications.exportFor(user.id),
        this.preferences.get(user.id),
        this.foundItems.countHandedInBy(user.id),
      ]);
    return {
      account,
      lostReports: reports,
      // Posse aprovada e objeto por entregar: só se apagam depois da entrega.
      awaitingHandover: await this.confirmations.awaitingHandover(
        reports.map(({ id }) => id),
      ),
      notifications,
      notificationPreferences: preferences,
      // Só quantos: os membros não veem objetos encontrados (FB-01).
      handedInItems,
    };
  }

  /**
   * Apaga tudo ou nada, numa transação. Uma perda com a posse aprovada fica até à entrega:
   * o vigilante precisa dela para entregar o objeto ao dono.
   */
  async erase(user: AuthUser): Promise<ErasedData> {
    await this.account(user);
    const result = await this.prisma.$transaction(async (tx) => {
      const ids = await this.lostItems.idsOf(tx, user);
      const kept = new Set(await this.confirmations.awaitingHandover(ids, tx));
      const erased = await this.lostItems.erase(
        tx,
        user,
        ids.filter((id) => !kept.has(id)),
      );
      await this.suggestions.anonymize(tx, { reportIds: erased, itemIds: [] });
      await this.confirmations.forgetReports(tx, erased);
      await this.notifications.forgetMember(tx, user.id);
      await this.preferences.reset(tx, user.id);
      await this.foundItems.forgetHandedInBy(tx, user.id);
      return { erasedReports: erased.length, keptReports: kept.size };
    });
    // Só contagens: nem quem pediu, nem as perdas (NFR-02).
    this.logger.log(`Dados apagados a pedido: ${JSON.stringify(result)}`);
    return result;
  }

  private async account({ id }: AuthUser) {
    // O id da sessão pode não ser um UUID (o login simulado aceita outros nos testes).
    const account = isUUID(id)
      ? await this.prisma.user.findUnique({
          where: { id },
          select: { name: true, email: true },
        })
      : null;
    if (!account) throw new NotFoundException();
    return account;
  }
}
