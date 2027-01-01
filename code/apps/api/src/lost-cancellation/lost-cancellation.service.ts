import { ConflictException, Injectable, Logger } from '@nestjs/common';
import type { AuthUser } from '../auth/session-token.js';
import { DeskConfirmationsService } from '../cases/desk-confirmations.service.js';
import {
  type LostItemView,
  LostItemsService,
} from '../lost-items/lost-items.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SuggestionsService } from '../suggestions/suggestions.service.js';

/**
 * O dono cancela uma perda (US-07). Numa só transação: a perda passa a «Cancelada» (F1),
 * as sugestões dela ficam obsoletas (F4) e, se o balcão já tiver aprovado a posse (F3),
 * nada muda. Cada fatia escreve nas suas tabelas, pelo seu serviço.
 */
@Injectable()
export class LostCancellationService {
  private readonly logger = new Logger(LostCancellationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly lostItems: LostItemsService,
    private readonly confirmations: DeskConfirmationsService,
    private readonly suggestions: SuggestionsService,
  ) {}

  async cancel(id: string, owner: AuthUser): Promise<LostItemView> {
    await this.prisma.$transaction(async (tx) => {
      // Primeiro o dono e o estado: a perda de outro membro dá sempre 404.
      await this.lostItems.cancel(tx, id, owner);
      if (await this.confirmations.hasApprovalFor(tx, id)) {
        throw new ConflictException(
          'A posse já foi aprovada no balcão: esta perda não se pode cancelar',
        );
      }
      await this.suggestions.closeOnCancel(tx, id);
    });
    this.logger.log(`Perda ${id} cancelada`);
    return this.lostItems.findOne(id);
  }
}
