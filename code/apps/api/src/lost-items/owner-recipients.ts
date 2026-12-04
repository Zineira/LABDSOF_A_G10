import { Injectable } from '@nestjs/common';
import { Recipient, Recipients } from '../notifications/recipients.js';
import { LostItemsService } from './lost-items.service.js';

/**
 * Quem avisar quando o vigilante valida uma sugestão (US-17): o dono da perda e o email
 * dele. Implementação da F1 para a F5, agora que a perda tem dono (US-31).
 */
@Injectable()
export class OwnerRecipients implements Recipients {
  constructor(private readonly lostItems: LostItemsService) {}

  async ofLostReport(lostReportId: string): Promise<Recipient | null> {
    const owner = await this.lostItems.ownerOf(lostReportId);
    return owner && { userId: owner.id, email: owner.email };
  }
}
