import { Injectable } from '@nestjs/common';
import { Recipient, Recipients } from '../notifications/recipients.js';
import { LostItemsService } from './lost-items.service.js';

/**
 * Quem avisar quando o vigilante valida uma sugestão (US-17): o dono da perda, o email
 * dele e a descrição da perda (US-36). Implementação da F1 para a F5, agora que a perda
 * tem dono (US-31).
 */
@Injectable()
export class OwnerRecipients implements Recipients {
  constructor(private readonly lostItems: LostItemsService) {}

  async ofLostReport(lostReportId: string): Promise<Recipient | null> {
    const owner = await this.lostItems.ownerOf(lostReportId);
    if (!owner) return null;
    const { description } = await this.lostItems.findOne(lostReportId);
    return { userId: owner.id, email: owner.email, lostItem: description };
  }
}
