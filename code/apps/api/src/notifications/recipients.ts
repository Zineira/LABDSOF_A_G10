import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const TEST_MEMBER_ID = '00000000-0000-4000-8000-000000000001';

export type Recipient = {
  userId: string;
  email: string;
  /** A descrição da perda, como a própria pessoa a registou (US-36). */
  lostItem: string;
};

/** Quem registou uma perda e para onde se envia o aviso. */
export abstract class Recipients {
  /** `null` se a perda não tiver dono (por exemplo, registada sem conta). */
  abstract ofLostReport(lostReportId: string): Promise<Recipient | null>;
}

/**
 * Para os testes: todos os avisos vão para o mesmo
 * endereço sintético, que só existe no simulador de email (EN-15).
 * Muda-se com NOTIFICATIONS_TEST_RECIPIENT.
 */
@Injectable()
export class TestRecipients implements Recipients {
  private readonly email: string;
  static readonly LOST_ITEM = 'Garrafa de água azul';

  constructor(config: ConfigService) {
    this.email = config.get<string>(
      'NOTIFICATIONS_TEST_RECIPIENT',
      'membro@lostfound.local',
    );
  }

  ofLostReport(): Promise<Recipient | null> {
    // O membro de teste do login simulado (Marta, migração dos utilizadores), para os
    // avisos aparecerem no centro de notificações de quem entra com ele.
    return Promise.resolve({
      userId: TEST_MEMBER_ID,
      email: this.email,
      lostItem: TestRecipients.LOST_ITEM,
    });
  }
}
