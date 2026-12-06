import { Injectable } from '@nestjs/common';
import type {
  LostReportOwner,
  LostReportOwners,
} from '../cases/lost-report-owners.js';
import type { LostReportResolver } from '../cases/lost-report-resolver.js';
import type { Prisma } from '../generated/prisma/client.js';
import { LostItemsService } from './lost-items.service.js';

/**
 * O nome de quem registou a perda, para o vigilante confirmar a identidade no balcão
 * (US-20, regra 6 do doc 04). Implementação da F1 para a F3.
 */
@Injectable()
export class OwnerNames implements LostReportOwners {
  constructor(private readonly lostItems: LostItemsService) {}

  async ofLostReport(lostReportId: string): Promise<LostReportOwner | null> {
    const owner = await this.lostItems.ownerOf(lostReportId);
    return owner && { name: owner.name };
  }
}

/**
 * Na entrega (US-24), a perda passa a «Resolvida»: de `POSSIBLE_MATCH` com aviso, ou de
 * `OPEN` sem aviso. Corre na transação da entrega. Uma perda cancelada, expirada ou já
 * resolvida fica como está.
 */
@Injectable()
export class ResolveOnHandover implements LostReportResolver {
  async resolve(
    tx: Prisma.TransactionClient,
    lostReportId: string,
  ): Promise<void> {
    await tx.lostItemReport.updateMany({
      where: { id: lostReportId, status: { in: ['OPEN', 'POSSIBLE_MATCH'] } },
      data: { status: 'RESOLVED' },
    });
  }
}
